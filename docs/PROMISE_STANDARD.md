# Promise standard (local)

Published and applied the same way to every party and councillor.

## 1. What counts

A commitment to a future, checkable change made by a party, councillor or candidate for the borough. Sources: manifestos, leaflets, hustings, council meetings, press statements, official social media.

## 2. Parameters

| Question | Example |
|---|---|
| Who benefits or pays | Older and disabled residents receiving home care |
| How much | £ a year (range), capital cost if any |
| When | Start date and/or deadline |
| From where | Named funding, or "not stated" |

Missing two or more, and not inferable from council documents within 7 days → **unscoreable**.

## 3. Ladder

```
promised → in plan → budgeted → delivering → delivered
                                      ↘ failed
       (any stage) ↘ quietly dropped
opposition pledge (separate)    unscoreable (separate)
```

| Status | Evidence |
|---|---|
| Promised | Archived primary source |
| In plan | Cabinet or committee decision, or a strategy adopted by the council |
| Budgeted | Line in the revenue budget or capital programme |
| Delivering | Service started, contract let, works on site |
| Delivered | Outcome met as worded |
| Failed | Deadline passed with evidence of non-delivery, or formally abandoned |
| Quietly dropped | Deadline passed, no statement, no evidence. Auto-flagged; confirmed by an editor after 30 days |
| Opposition pledge | Made by a party not in control. Costed; tracked if that party later takes control or the administration adopts it |

## 4. Costing

Use council figures first (budget report, cabinet papers). Otherwise a documented estimate with a range. Always show per Band D home and share of the net budget. A promise to freeze or cut council tax is costed as the income forgone.

## 5. Rewording, reply, process

* Rewording → new version, visible diff.
* Council decisions (M7): each day `.github/workflows/daily-decisions.yml` fetches Cabinet and Full Council decisions and asks Claude which open pledges of the party running the council each new one moves, with the decision's exact words (code rejects any quote not found word for word). Suggestions arrive as a pull request that appends the event to each card; merging it is the editor's confirmation, closing it rejects them. A status only moves up the ladder this way, never down, except to "failed" when a decision abandons a pledge. Opposition pledges are never linked: a council decision cannot move them, the same rule for every party.
* Right of reply for any councillor or party, published within 5 working days. Replies and corrections go to boroughs@guzh.uk, which every card and footer shows; a reply is added to the card's `replies` as sent, with the sender's public role and the date.
* One editor's approval per merge: the project owner's, Pavel Guzhikov's (his decision of 17 October 2026; until then the rule said two editors, and the two were the owner and the AI Journalist). The AI Journalist (Claude, an AI; called The Robot in the October 2026 sign-off) checks first: it finds pledges, drafts cards and checks each quote word for word against its source; the editor reads every card and decides. The AI Journalist never approves, nothing is published on its word alone, and the site says an AI takes part wherever it does: an approved card reads "Checked by the AI Journalist and approved by Pavel Guzhikov" (`packages/schema/src/editorial.ts`). Sign-offs already given stay valid. Reader submissions go to triage; volume never changes a status.
* Editors declare party membership and residence ward. A card about a party an editor belongs to is approved by an editor from outside it.
* Quarterly audit of a 10% sample by someone outside the project.

## 6. Which pledges get a card

The same rule for every party, so nobody chooses the easy pledges for one side and the hard ones for the other.

* **Manifestos:** each party's own headline pledges, as the party marks them. For May 2026 that is the eight pledges on page 2 of Labour's manifesto and the nine "Key commitment" boxes in the Conservative manifesto. Other manifesto pledges get cards when an editor has capacity, taking each manifesto in page order.
* **Who is the administration** comes from seats in the council's own records (more than half the seats), never from a party name. With no overall control, every party's pledges are opposition pledges.
* **Starting status:** the administration's pledges start at "promised" and move up only on evidence from council papers. Opposition pledges are "opposition pledge" (`not_in_power`).
* **Quotes** are copied exactly as printed, typos included, with the PDF page. The manifesto is archived (Wayback Machine) and its SHA-256 recorded in `content/parties.yaml`. A copy is stored in `content/manifestos/<party id>.pdf`, so the quote check does not depend on sites that refuse GitHub; it is used only while its SHA-256 matches.
* **Order on the site:** newest first, then by id. No party is listed first by design.
* **Editor check:** cards drafted by the build carry `editor_check_required: true` and show "Awaiting editor check" until the editor has read each quote against the page, after the AI Journalist's check, and applied the 7-day unscoreable rule (§2). Then the flag is set to `false`, and the card reads "Checked by the AI Journalist and approved by Pavel Guzhikov".

## 7. Finding new pledges

The same places for every party, every two weeks (docs/PLEDGE_FINDER.md):

* **Where:** each party's local website, the council's news (commitments by named councillors), Cabinet and Full Council, by-election candidates, and the next two pledges from each manifesto in page order until every manifesto is covered.
* **Who:** the AI Journalist, as a scheduled task. It drafts cards marked "Awaiting editor check" and opens a pull request; it never merges one. A place it cannot read is listed in the pull request, never skipped silently.
* **The guard:** `pnpm --filter @borough-ledger/schema promises:quotes` reads the source of every new version and fails unless its quote is there word for word, on the cited page, with an archived copy. CI runs it on every pull request. A photo of a leaflet cannot be read by code; the check marks it for the editor to read by eye.
