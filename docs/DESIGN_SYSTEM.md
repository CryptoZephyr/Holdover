# Holdover design system

Status: written 17 Dec 2026, after the first UI was rejected for being generic and hard to read. This replaces the old ledger sheet. The method follows Tommy's earlier systems (Fuse, Bulkhead, Tach and the Frontend Design System README). Their palettes, fonts and identities are not reused.

## Constraints any design must respect

- Every verdict is shown with its word and its icon, as well as its colour. Colour is never the only signal.
- A verdict is never shown without its evidence one tap away: the audit quote, the deployed file and lines, the contract address, and whether a script found both quotes word for word.
- Scores are shown for both repeat runs side by side. Neither run is styled as the main one.
- Mobile first. Tommy reviews on a phone, and judges often open links on one. Everything works at 360px wide without sideways scrolling of the page.
- WCAG 2.2 AA contrast, full keyboard use and visible focus.
- The user's SubQ key handling is stated on the form, in plain words.

## 1. The design problem in one line

A reader must see, within two seconds, how many of a protocol's audit findings are still live in the deployed code, and within ten seconds, the exact audit sentence and the exact deployed lines that prove one of them.

If a screen doesn't help a reader count verdicts, check one verdict's evidence, or compare Holdover with the retrieval baseline, cut it.

## 2. Who looks, and what they need

- **Judge on a phone:** what is this, does it work on real protocols, and is the K3 result real? They need the one-line claim, the score comparison and the K3 finding with both quotes.
- **Protocol team or auditor:** which findings are STILL LIVE or CHANGED in my deployment, and where exactly? They need counts, a filter by verdict and file:line for each finding.
- **Skeptic:** are the quotes real? They need the verification state on every finding, and the gate status when the holdover pass overturned or was blocked.

## 3. Principles

1. **The ruling comes first, then the exhibits.** Each finding row reads ruling (verdict), docket id, title. Expanding it shows Exhibit A (the audit quote) beside Exhibit B (the deployed lines).
2. **Status is word plus icon plus colour.** STILL LIVE uses a filled warning triangle, CHANGED a half-filled circle, FIXED a check in a circle, and NOT IN DEPLOYED CODE a dashed circle. The shapes differ so the four read apart in greyscale.
3. **Numbers are objects.** Counts and scores are set large in tabular mono with small labels, so columns line up and can be compared down a page.
4. **Verified is a seal, not a footnote.** "Quotes verified" carries a seal icon and sits in the row header. An unverified finding says so in the row and in the exhibit.
5. **Show both runs, rank neither.** Run 1 and Run 2 are equal tabs and equal columns.
6. **Alignment over boxes.** Thin rules, a visible column grid and type weight separate information. Boxes are used only for the exhibits, because they are quotations.

## 4. Identity: the evidence docket

Holdover rules on audit findings the way a court docket lists cases: a numbered entry, a ruling and exhibits. That gives it an identity of its own, away from dashboards and away from crypto neon.

Signature elements, at least one on every screen:

1. **Docket band:** the dark top band with the HOLDOVER wordmark set in tight uppercase display type and a mono case line, for example `DOCKET · 5 PROTOCOLS · 15 LABELLED FINDINGS`.
2. **Ruling stamp:** a rectangular verdict badge with icon, uppercase word and a 2px rule in the verdict colour on its tint. Square corners, like a rubber stamp.
3. **Exhibit pair:** Exhibit A (audit text) and Exhibit B (deployed code with real line numbers in a gutter), each headed by a mono label and the verification seal. Side by side on desktop, stacked on phones.
4. **Tally strip:** the four verdict counts as large tabular numbers with stamp icons, at the top of every protocol and every live result.

## 5. Colour: 60 / 30 / 10

| Share | Token | Hex | Use |
|---|---|---|---|
| 60% | `--paper` | `#EEF0EC` | page background, a cool archive grey-green |
| 60% | `--sheet` | `#FAFBF8` | rows, exhibits, inputs |
| 30% | `--docket` | `#14212E` | top band, footer, table header rows, selected tab |
| 30% | `--ink` | `#111A22` | text, 15.3:1 on paper |
| 30% | `--ink-2` | `#46525C` | secondary text, 7.0:1 on paper, 7.7:1 on sheet |
| 30% | `--rule` | `#D3D8D2` | 1px rules and grid lines, decorative only |
| 10% | `--accent` | `#2B44D6` | primary button fill (white text 7.2:1), focus ring, active tab rule, score bars for Holdover |
| 10% | `--accent-text` | `#2338B5` | links, 7.9:1 on paper |

On the docket band, text is `#EEF0EC` (14.2:1) and secondary text `#A9B6C2` (7.9:1). The accent on docket uses `#9DB0FF` (7.8:1).

Verdict tokens sit outside the 60/30/10 split. They are data, used only on stamps, tally icons and the 2px rule of an expanded row.

| Verdict | Icon | Text and rule | Tint | Contrast on tint / sheet |
|---|---|---|---|---|
| STILL LIVE | filled triangle | `#B11F1F` | `#FCEBEA` | 5.9 / 6.6 |
| CHANGED | half circle | `#8A4A00` | `#FDF0DC` | 6.1 / 6.6 |
| FIXED | check circle | `#1C6B3E` | `#E6F3EA` | 5.7 / 6.3 |
| NOT IN DEPLOYED CODE | dashed circle | `#4A5560` | `#E9ECEF` | 6.4 / 7.3 |

The accent is blue so it can never be mistaken for a verdict colour.

## 6. Type

Self-hosted with `next/font/google` (downloaded at build, served from our own domain, `display: swap`).

- **Display and UI: Schibsted Grotesk** (400 to 800). An editorial grotesk with a high x-height. It reads well at 15px in dense rows and has real weight at 64px. It isn't one of the default product fonts (Inter, Geist), so the page doesn't look like a template.
- **Data and code: JetBrains Mono** (400, 600). Clear 0/O and 1/l/I for addresses and hashes, tabular figures for counts and scores, and code ligatures turned off so quoted Solidity is exact.

Scale (phone / desktop): hero 44 / 80, h2 28 / 40, h3 20 / 24, body 16 / 16, row title 15 / 16, metadata 11 / 12 (mono, uppercase, 0.12em tracking), numbers in tallies 32 / 44 mono.

## 7. Spacing and layout

4px base. Micro steps 4, 8, 12, 16 inside rows and exhibits. Macro steps 48, 72, 112 between sections. Content max width 1200px. Gutters 16px on phones, 32px on tablets, 48px on desktop. A 12-column grid on desktop: the hero uses 7/5, exhibits 6/6, and the scores table runs full width.

## 8. Components and libraries

- **Radix Tabs** (`@radix-ui/react-tabs`) for protocol tabs and Run 1 / Run 2. Keyboard arrows and ARIA come built in, which hand-made tabs usually get wrong.
- **Radix Accordion** (`@radix-ui/react-accordion`) for finding rows. Correct button semantics and `aria-expanded`, and closed rows don't render their exhibits, which keeps the 291-finding Uniswap page light.
- **lucide-react** for the verdict, seal and stage icons. Tree-shaken, so only the icons used are shipped.
- **No shadcn/ui or Tailwind.** shadcn's defaults would pull the look back to a stock template, and this app has about ten components. Radix gives the behaviour, and our CSS gives the identity.
- **No syntax-highlighting library for quoted code.** Highlight colours would compete with the verdict colours. Code shows in mono with a line-number gutter taken from the verifier's real line numbers, and that's what readers check.

Components: DocketBand, Footer, VerdictStamp, Tally, ScoreBoard (method by set by run, with bars), FindingList (verdict filter, search, accordion rows), Exhibit (audit and code variants), GateNote, StageList (live progress), EmptyState, ErrorState.

## 9. Motion

Only to explain state: accordion open (150ms height and opacity), progress bar fill, and the active stage pulse in a live run. Everything respects `prefers-reduced-motion`. No count-up numbers.

## 10. Accessibility

AA contrast for every text pair above. Focus ring 2px `--accent` with 2px offset, `#9DB0FF` on the docket band. Every stamp has its word. Tally icons are `aria-hidden` next to their words. Live progress is announced through `aria-live="polite"`, errors through `role="alert"`. Touch targets are at least 44px tall.

## 11. States

- **Empty:** no findings for a filter says so and offers to clear the filter.
- **Loading:** a live run shows the stage list with elapsed seconds, and explains that Savant reasons for several minutes.
- **Error:** a plain sentence from the backend with what to do next (check the address, wake the backend, check the key).
- **Unverified:** shown in the row header and in the exhibit, not hidden.

## 12. What we chose not to do

- No dashboard cards grid, charts for decoration or dark crypto neon.
- No terminal styling, even though there is a CLI. The CLI is documented in the README.
- No pill buttons, glow, gradients or blurred shadows.
- No count-up animations.
- No pre-selected "best run". No em dashes in UI copy.
