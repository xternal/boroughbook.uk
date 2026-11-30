import { counterFromEnv, isNotAReader } from "@/lib/views";
import { askToTrack, isAskableCouncil } from "@/lib/councilRequests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * POST /api/ask-to-track { council: "<slug>" }: one more reader asking for that council's promises to be tracked
 * (lib/councilRequests.ts). Only from the site's own pages, only from a browser, and once a day per connection.
 */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || isNotAReader(req.headers.get("user-agent"))) return json(403, { ok: false, message: "Please ask from the page itself." });
  const body = (await req.json().catch(() => null)) as { council?: unknown } | null;
  if (!isAskableCouncil(body?.council)) return json(400, { ok: false, message: "We could not find that council. Reload the page and try again." });
  const counter = counterFromEnv();
  if (!counter) return json(503, { ok: false, message: "Requests are not being counted here." });
  const client = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  try {
    return json(200, { ok: true, ...(await askToTrack(counter, body.council, client)) });
  } catch {
    return json(503, { ok: false, message: "We could not count it just now. Please try again in a few minutes." });
  }
}
