import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { Party } from "./content";
import { readStoredManifesto } from "./stored-manifesto";

const root = join(import.meta.dirname, "..", "..", "..");
const parties = Party.array().parse((parse(readFileSync(join(root, "content", "parties.yaml"), "utf8")) as { parties: unknown }).parties);
const tmp = mkdtempSync(join(tmpdir(), "manifestos-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("stored manifestos", () => {
  it.each(parties.map((p) => [p.id, p] as const))("%s: a copy is stored, matches its SHA-256 and has text", async (_, party) => {
    const got = await readStoredManifesto(root, party);
    expect(got).toHaveProperty("pages");
    if (got && "pages" in got) expect(got.pages.join("").length).toBeGreaterThan(1000);
  }, 30_000);

  it("refuses a file that is not the recorded one, and says when none is stored", async () => {
    const party = parties[0]!;
    expect(await readStoredManifesto(tmp, party)).toBeNull();
    mkdirSync(join(tmp, "content", "manifestos"), { recursive: true });
    writeFileSync(join(tmp, "content", "manifestos", `${party.id}.pdf`), "%PDF-another file");
    expect(await readStoredManifesto(tmp, party)).toMatchObject({ error: expect.stringContaining("is not the recorded file") });
  });
});
