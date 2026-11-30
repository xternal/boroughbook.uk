import { describe, expect, it } from "vitest";
import { askToTrack, isAskableCouncil, onceKey, readRequests, REQUESTS_KEY } from "@/lib/councilRequests";

/** A tiny Upstash stand-in: SET NX EX, HINCRBY, HGET, HGETALL. */
function fakeUpstash() {
  const kv = new Map<string, string>();
  const hash = new Map<string, Map<string, number>>();
  const sent: string[][] = [];
  const f = (async (_url: string, init: RequestInit) => {
    const cmds = JSON.parse(String(init.body)) as string[][];
    sent.push(...cmds);
    const out = cmds.map(([op, key, a, b]) => {
      if (op === "SET") return { result: kv.has(key!) ? null : (kv.set(key!, a!), "OK") };
      const h = hash.get(key!) ?? new Map<string, number>();
      hash.set(key!, h);
      if (op === "HINCRBY") return { result: h.set(a!, (h.get(a!) ?? 0) + Number(b)).get(a!) };
      if (op === "HGET") return { result: h.has(a!) ? String(h.get(a!)) : null };
      if (op === "HGETALL") return { result: [...h].flatMap(([k, v]) => [k, String(v)]) };
      throw new Error(op);
    });
    return new Response(JSON.stringify(out));
  }) as unknown as typeof fetch;
  return { f, sent };
}
const counter = { url: "https://kv.example", writeToken: "secret", readToken: "read" };

describe("Count me in (asking for a council to be tracked)", () => {
  it("accepts only councils on the site", () => {
    expect(isAskableCouncil("swindon")).toBe(true);
    for (const x of ["", "hammersmith-fulham-nope", "council-tax", 3, null]) expect(isAskableCouncil(x)).toBe(false);
  });

  it("counts a connection once a day per council, and stores no address", async () => {
    const { f, sent } = fakeUpstash();
    const day = new Date("2026-11-30T12:00:00Z");
    expect(await askToTrack(counter, "swindon", "203.0.113.7", day, f)).toEqual({ counted: true, count: 1 });
    expect(await askToTrack(counter, "swindon", "203.0.113.7", day, f)).toEqual({ counted: false, count: 1 });
    expect(await askToTrack(counter, "swindon", "198.51.100.2", day, f)).toEqual({ counted: true, count: 2 });
    expect(await askToTrack(counter, "camden", "203.0.113.7", day, f)).toEqual({ counted: true, count: 1 });
    expect(await askToTrack(counter, "swindon", "203.0.113.7", new Date("2026-12-01T12:00:00Z"), f)).toEqual({ counted: true, count: 3 });
    expect(JSON.stringify(sent)).not.toMatch(/203\.0\.113|198\.51\.100/);
    // The once-a-day key lasts one day.
    expect(sent.find((c) => c[0] === "SET")).toEqual(["SET", onceKey("secret", "203.0.113.7", "swindon", day), "1", "NX", "EX", "86400"]);
    expect(await readRequests(counter, f)).toEqual([
      { council: "Swindon", slug: "swindon", requests: 3 },
      { council: "Camden", slug: "camden", requests: 1 },
    ]);
    expect(sent.at(-1)).toEqual(["HGETALL", REQUESTS_KEY]);
  });
});
