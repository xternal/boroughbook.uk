/**
 * "Track my council": how many readers have asked for a council's promises to be tracked, one number per council,
 * kept in the same Upstash database as the page views (lib/views.ts) and public at /council-requests.json. Nothing
 * about the reader is kept: a connection counts once a day per council, which is checked with a one-way key made from
 * the connection's address, the date and the council, mixed with a secret, and deleted after a day.
 */
import { createHmac } from "node:crypto";
import { OTHER_BOROUGHS } from "./boroughList";
import type { Counter } from "./views";

export const REQUESTS_PATH = "/council-requests.json";
export const REQUESTS_KEY = "boroughbook:council-requests";
const ONCE_SECONDS = 86_400;
const TIMEOUT_MS = 3_000;

/** Only councils on the site can be asked for. */
export const isAskableCouncil = (slug: unknown): slug is string => typeof slug === "string" && OTHER_BOROUGHS.some((b) => b.slug === slug);

/** The once-a-day key: no address in it, and no way back to one without the secret. */
export const onceKey = (secret: string, client: string, slug: string, now = new Date()) =>
  `boroughbook:asked:${createHmac("sha256", secret).update(`${client}|${now.toISOString().slice(0, 10)}|${slug}`).digest("hex").slice(0, 32)}`;

type Fetch = typeof fetch;

async function pipeline(counter: Counter, commands: string[][], token: string, f: Fetch): Promise<{ result?: unknown }[]> {
  const r = await f(`${counter.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`counter answered ${r.status}`);
  return (await r.json()) as { result?: unknown }[];
}

/** Adds one for a council, once a day per connection; answers the council's count after it. */
export async function askToTrack(counter: Counter, slug: string, client: string, now = new Date(), f: Fetch = fetch): Promise<{ counted: boolean; count: number }> {
  const [first] = await pipeline(counter, [["SET", onceKey(counter.writeToken, client, slug, now), "1", "NX", "EX", String(ONCE_SECONDS)]], counter.writeToken, f);
  const counted = first?.result === "OK";
  const [n] = await pipeline(counter, [counted ? ["HINCRBY", REQUESTS_KEY, slug, "1"] : ["HGET", REQUESTS_KEY, slug]], counter.writeToken, f);
  return { counted, count: Number(n?.result ?? 0) || 0 };
}

/** Every council's count, most asked first. */
export async function readRequests(counter: Counter, f: Fetch = fetch): Promise<{ council: string; slug: string; requests: number }[]> {
  const [a] = await pipeline(counter, [["HGETALL", REQUESTS_KEY]], counter.readToken, f);
  const flat = Array.isArray(a?.result) ? (a.result as string[]) : [];
  const out: { council: string; slug: string; requests: number }[] = [];
  for (let k = 0; k + 1 < flat.length; k += 2) {
    const b = OTHER_BOROUGHS.find((x) => x.slug === flat[k]);
    if (b) out.push({ council: b.short, slug: b.slug, requests: Number(flat[k + 1]) });
  }
  return out.sort((x, y) => y.requests - x.requests || x.council.localeCompare(y.council));
}
