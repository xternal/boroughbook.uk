import { counterFromEnv } from "@/lib/views";
import { readRequests } from "@/lib/councilRequests";

/**
 * /council-requests.json: how many readers have asked for each council's promises to be tracked (lib/councilRequests.ts).
 * Public totals, nothing about any reader. Cached for ten minutes.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=600, s-maxage=600" };

export async function GET() {
  const counter = counterFromEnv();
  if (!counter) return new Response(JSON.stringify({ generated_at: new Date().toISOString(), councils: [] }), { headers: { ...HEADERS, "x-requests-counter": "not connected here" } });
  try {
    return new Response(JSON.stringify({ generated_at: new Date().toISOString(), councils: await readRequests(counter) }), { headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ error: "the counter cannot be read now" }), { status: 503, headers: { ...HEADERS, "cache-control": "no-store" } });
  }
}
