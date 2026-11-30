"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MENU, PROMISES_ITEM, menuItemFor, promisesFrom, sectionForPath, sectionHref, sectionLabel, type SectionId } from "@/lib/nav";

/** Hammersmith & Fulham's menu: five pages, as [id, label]. */
const ITEMS = MENU.map((id) => [id, sectionLabel(id)] as const);

/** A borough page's own sections, on that page: [id, label], each a part of the long page at `base`. */
/** `current` marks the item a sub-page belongs to (a council's decoder page is under "Every council"). */
export type BoroughSections = { base: string; items: readonly (readonly [string, string])[]; current?: string };

/**
 * The top bar's menu. One rule: an item is highlighted when you are where it leads. Hammersmith & Fulham's items are
 * pages, so the page's section is highlighted on that page and the pages under it (the gap, Balance it and Payments are
 * under Budget), and nothing on the home page, which is every section at once. Another council's items are parts of its one long page, so there the section in view is.
 * Every menu has Promises: another council's ends with "H&F promises", leading to Hammersmith & Fulham's with the way back (decision 30).
 * On narrow screens the highlighted item is kept in view.
 */
export function SectionNav({ borough }: { borough?: BoroughSections } = {}) {
  const path = usePathname() ?? "/";
  // Hammersmith & Fulham's sections, or another council's parts of its page (followed as you scroll; Promises comes after them).
  const items = borough ? borough.items : ITEMS;
  const statement = !!borough && path === borough.base;
  const [inView, setInView] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const current = statement ? inView : borough ? (borough.current ?? null) : menuItemFor(sectionForPath(path));
  const href = (id: string) => (borough ? `${borough.base}#${id}` : sectionHref(id as SectionId));

  // On a council's long page, follow the section in view: the last one whose top has passed just under the bar.
  useEffect(() => {
    if (!statement) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = 96;
      let found: string | null = null;
      for (const [id] of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) found = id;
      }
      // At the very bottom the last short section may never reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) found = items[items.length - 1]![0];
      setInView(found);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [statement, items]);

  // Keep the highlighted item visible when the menu scrolls sideways on a phone: straight away once layout and
  // fonts have settled, again if the menu changes size, and smoothly when the section in view changes.
  const first = useRef(true);
  useEffect(() => {
    const n = nav.current;
    if (!n || !current) return;
    const align = (smooth: boolean) => {
      const a = n.querySelector<HTMLAnchorElement>(`a[data-section="${current}"]`);
      if (!a || n.scrollWidth <= n.clientWidth) return;
      const offset = a.getBoundingClientRect().left - n.getBoundingClientRect().left + n.scrollLeft;
      n.scrollTo({ left: offset - (n.clientWidth - a.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
    };
    const smooth = !first.current;
    first.current = false;
    const frame = requestAnimationFrame(() => align(smooth));
    let live = true;
    document.fonts?.ready.then(() => live && align(false));
    const ro = new ResizeObserver(() => align(false));
    ro.observe(n);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [current]);

  return (
    <nav className="sections" aria-label="Sections" ref={nav}>
      {items.map(([id, label]) => (
        <a key={id} href={href(id)} data-section={id} aria-current={id === current ? (statement ? "location" : "page") : undefined}>
          {label}
        </a>
      ))}
      {borough ? (
        <a href={promisesFrom(borough.base)} data-section={PROMISES_ITEM.id}>
          <span aria-hidden="true">{PROMISES_ITEM.label}</span>
          <span className="sr-only">{PROMISES_ITEM.spoken}</span>
        </a>
      ) : null}
    </nav>
  );
}
