/*
 * The stored copy of a party's manifesto, content/manifestos/<party id>.pdf: read instead of the network, because the
 * party's site and the Wayback Machine can both refuse GitHub's runners. It counts only while it is byte for byte the file
 * whose SHA-256 is in content/parties.yaml. The same rule for every party. Used by the CLIs only.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Party } from "./content";
import { type SourceText, pdfPages } from "./source-text";

export const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

/** Null when no copy is stored (read the network instead); an error, never a fallback, when the copy is not the recorded file. */
export async function readStoredManifesto(root: string, party: Pick<Party, "id" | "manifesto">): Promise<SourceText | null> {
  const name = `content/manifestos/${party.id}.pdf`;
  const path = join(root, name);
  if (!existsSync(path)) return null;
  const bytes = new Uint8Array(readFileSync(path));
  const got = sha256(bytes);
  if (got !== party.manifesto.sha256) return { error: `${name} is not the recorded file: SHA-256 ${got}, expected ${party.manifesto.sha256}` };
  return { pages: await pdfPages(bytes), bytes };
}
