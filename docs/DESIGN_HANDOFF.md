# Design handoff

The prototype (`prototype/index.html`) sets the structure, interactions and visual direction. This brief covers what is agreed and what is open.

## Product in one line

Your council tax bill, turned into a readable account of your council's money and promises.

## Principles

1. **Start from the resident's own number.** The bill comes first; everything else explains it.
2. **The gap is the story.** Councils must balance every year. The orange gap (and hatched one-off reserves) is the visual thread from "the gap" to "balance it".
3. **Cleanest possible information design.** Numbers large, labels small and grey, hairlines instead of boxes, one typeface. Boxes only for the balance-it result and the promise detail.
4. **Never look official.** No council logo, crest, colours or typefaces. "Independent" on every page.
   The site's own mark: an open book on its blue (#2457f5 to #1b40c9), with three rising bars for the money and an orange (#f2600c) bookmark for the promises being tracked (`apps/web/app/icon.svg`, `components/Logo.tsx`, `lib/logo.ts`). Drawn to read at 16 px: no text lines, bold bars.
5. **Neutral.** No party colours anywhere. Red and green only for deltas and statuses.
6. **Provenance one glance away.** A coloured dot and a word: sourced (green), approx (amber), test (red).
7. **No middle-dot (·) separators.** Use layout, alignment, line breaks or commas.
8. **People always know where they are.** Every menu item is a page of its own (`/bill`, `/budget`, `/gap`, `/balance`, `/promises`, `/wards`, `/payments`, `/method`). The top bar highlights an item when you are where it leads (`aria-current`): on its page and the pages under it (a promise card lights up Promises, a supplier lights up Payments), nothing on the home page, which is every section at once, and on another council's long page, whose items are anchors, the section in view as you scroll. Every menu has Promises: on another council's page it comes last, reads "H&F promises" and leads to Hammersmith & Fulham's promises (decision 30, 19 Oct 2026); the link carries `?from=<slug>`, and `/promises` then opens with "Promises are tracked only in Hammersmith & Fulham so far" and a link back to the council the reader came from (30 Nov 2026, after a reader on Swindon's page felt the site switch places). On a phone the highlighted item stays visible in the scrolling menu.

## Information architecture

```
/                     The overview: the opening, then the promises (how many, the latest changes, what is due next; decision 30), then every section on one page (old /#bill-style links still land here); each heading links to its own page
/bill                 Your bill, and next year's options for the band picked (?band=D to share a band: not built yet)
/budget               The budget, with everyday services and care for adults and children (/budget#case-care)
/budget/[service]     Service drill-down: sub-lines, trend, gross vs net, savings, related pledges
/gap                  How this year's gap opened and closed
/balance?s=…          Balance it on its own page (shareable, share image); ?promise=<id> opens it with that pledge picked
/promises             Ledger with filters, kept in the address (?side=, ?status=, ?topic=) and applied on the server
/promise/[id]         Card page (share image)
/councillor/[id]      Councillor: ward, roles, pledges
/ward/[id]            v1: councillors, ward pledges, local issues
/payments             Payments explorer
/supplier/[id]        Supplier history
/method               How it works: the council's rules, quality labels, sources, questions
```

## Screens in priority order

1. Your bill: desktop and mobile; band picker, discount, split, "your £X pays for".
2. Balance it: mobile as a bottom sheet of levers with the result pinned; desktop as in the prototype.
3. Promise card page + 1200×630 share image (quote, actor, status, £ per Band D home, "paid for by").
4. Service drill-down.
5. Ward page (postcode entry → ward).
6. Payments explorer and supplier page.
7. Councillor page.
8. Method page.

## Components and states

| Component | States |
|---|---|
| Band picker | A–H; discount on/off |
| Split bar | council vs GLA; GLA expanded into police, fire, transport when data exists |
| Ranked rows | default, hover, focus; quality dot on hover |
| Flow (desktop) / ranked lists (mobile) | base; hover link; drill-down |
| Waterfall | pressure (orange), funding/closing (blue), savings (grey), one-off (hatched orange), subtotal and total (ink) |
| Lever | at base, changed, over limit (red value), government-controlled label |
| Toggle | on/off with cost |
| Result panel | still to find (red), balanced (green), spare (blue); flags: referendum, one-off, below safe minimum, section 114 |
| Promise row | each status; test card mark; overdue; the whole row is one link to its card, ending "Open the promise →" |
| Ladder | 5 steps; single-message variant for opposition, unscoreable, failed, quietly dropped |
| Timeline | promised, in plan, budgeted, delivering, delivered, deadline, deadline missed, today |
| Payments table | loading, empty, filtered, redacted aggregate row |

## Tokens (from the prototype)

| Token | Light | Dark |
|---|---|---|
| bg | `#FFFFFF` | `#241F1A` (dark brown: never black or navy, Pavel's dark palette from 12 Oct 2026) |
| sunk / raised | `#F5F5F6` / `#FFFFFF` | `#2E2822` / `#39322B` |
| line / line-strong | `#E7E7EA` / `#D4D4D8` | `#38332D` / `#443F39` |
| ink / muted / faint | `#0B0B0D` / `#61616B` / `#6B6B74` | `#EFE7DA` (13.3:1, never above 14:1) / `#C0B5A4` / `#A59A88` |
| accent (links, focus, where you are) | `#2457F5` | `#E2B26F` (amber) |
| funding | `#2457F5` | `#8AA3EC` (the only blue in dark mode) |
| services | `#52525B` | `#C0B5A4` |
| gap, reserves | `#F2600C` | `#E6844F` |
| gap as text ("Today" in a timeline, the "one-off" pill) | `#AD3F00` (passes AA on white, grey panels and its own pill) | `#F2A77A` |
| GLA | `#A1A1AA` | `#7A7064` |
| good / warn / bad | `#15803D` / `#92400E` / `#B91C1C` | `#7FC78C` / `#E3C85B` / `#EF9C90` |
| text on green and blue pills | `#166534` / `#1D45CF` | `#7FC78C` / `#9FB4F0` |

Type: Geist 400–700, self-hosted in production; tabular figures only on numbers (not body text, or hyphens widen). Scale 56 / 48 / 28 / 24 / 17 / 15 / 13 / 12. Radius 8 controls, 14 panels. Section spacing 72px.

## Copy

Resident's words: "bins", "care for older people", "running the council". Every figure has a unit and a year. Pledges quoted verbatim with date and venue.

## Deliverables

Figma or Claude Design canvas: screens above, desktop and mobile, light and dark; component sheet; share-image templates; tokens file.
