import { OTHER_BOROUGHS } from "./boroughList";

/**
 * Where a reader came to /promises from, when another council's menu (or the council tax decoder's) sent them:
 * ?from=<slug>. Only known pages count, so the address cannot put words or links of its own on the page.
 */
export function cameFrom(from: string | string[] | undefined): { name: string; href: string; council?: string } | null {
  const slug = Array.isArray(from) ? from[0] : from;
  if (!slug) return null;
  if (slug === "council-tax") return { name: "the council tax decoder", href: "/council-tax" };
  const b = OTHER_BOROUGHS.find((x) => x.slug === slug);
  return b ? { name: b.short, href: b.href, council: b.slug } : null;
}
