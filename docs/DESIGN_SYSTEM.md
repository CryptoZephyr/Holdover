# Holdover design system

Status: revised 17 Dec 2026. The first two UIs were rejected as generic, dense and hard to read on a phone. Tommy picked the case-file direction (mockup B) over a poster direction, and asked for better code cards. Sections 4 to 6 and 8 below describe that direction. The method follows Tommy's earlier systems (Fuse, Bulkhead, Tach and the Frontend Design System README). Their palettes, fonts and identities are not reused.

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

1. **The ruling comes first, then the exhibits.** Each finding row reads ruling (verdict), finding id, title. Expanding it shows what the audit said beside what the deployed code says.
2. **Status is word plus icon plus colour.** STILL LIVE uses a filled warning triangle, CHANGED a half-filled circle, FIXED a check in a circle, and NOT IN DEPLOYED CODE a dashed circle. The shapes differ so the four read apart in greyscale.
3. **Numbers are objects.** Counts and scores are set large in tabular mono with small labels, so columns line up and can be compared down a page.
4. **Verified is a seal, not a footnote.** "Quotes verified" carries a seal icon and sits in the row header. An unverified finding says so in the row and in the exhibit.
5. **Show both runs, rank neither.** Run 1 and Run 2 are equal tabs and equal columns.
6. **Alignment over boxes.** Thin rules, a visible column grid and type weight separate information. Boxes are used only for the exhibits, because they are quotations.

## 4. Identity: the case file

Holdover reads like an investigation write-up: a serif headline states what happened, the auditor's sentence is quoted like testimony, and the deployed code sits under it as the evidence. A ruling is an ink stamp. This keeps it away from dashboards and crypto neon, and lets the story lead with the evidence right under it.

Signature elements:

1. **Serif claim:** "Audited isn't *fixed.*" with the last word in red italic, and a headline per case ("The report said Code Corrected. The check it flagged never changed.") with the quoted words underlined in red tint.
2. **Ink stamp:** the verdict as a slightly rotated stamp with icon and word, in the verdict colour.
3. **Testimony and evidence:** the audit sentence in large italic serif with a red rule, then the code card.
4. **Code card:** a light paper card, not a dark terminal panel. A caption bar names the file with its line range and links the contract address. Lines wrap instead of scrolling sideways, real line numbers sit in a gutter, comments are dimmed, and the verification seal sits under the card.

## 5. Colour: 60 / 30 / 10

| Share | Token | Hex | Use |
|---|---|---|---|
| 60% | `--bg` | `#F7F2E8` | warm paper background |
| 60% | `--paper` | `#FFFCF5` | case document, rows, forms |
| 60% | `--code` | `#FBF6EC` | code card |
| 30% | `--ink` | `#1F1A14` | text and primary buttons, 15.5:1 on bg |
| 30% | `--ink-2` | `#5F574C` | secondary text and line numbers, 6.4:1 on bg |
| 30% | `--line` / `--line-2` | `#E3D9C8` / `#CFC3AE` | rules and borders, decorative |
| 10% | `--red` | `#B3301B` | the accent: "fixed." in the claim, quote rules, active tab, focus ring, Holdover's score bar. 5.6:1 on bg |

Verdict tokens sit outside the split and appear only with their word and icon:

| Verdict | Icon | Colour | Tint | Contrast on bg / paper |
|---|---|---|---|---|
| STILL LIVE | triangle | `#A3261A` | `#FBE7E3` | 6.6 / 7.2 |
| CHANGED | half circle | `#8A4A00` | `#FBEEDB` | 6.2 / 6.7 |
| FIXED | check circle | `#2D6A3E` | `#E5F1E7` | 5.8 / 6.3 |
| NOT IN DEPLOYED CODE | dashed circle | `#55606B` | `#ECEDEE` | 5.8 / 6.3 |

## 6. Type

Self-hosted with `next/font/google`, `display: swap`.

- **Newsreader** (serif, optical sizes) for headlines, case titles, finding titles, big numbers and quoted audit text. It reads like reporting.
- **Instrument Sans** for body text and UI. Open and very legible at 15 to 17px.
- **Fragment Mono** for code, addresses and ids. Ligatures off, so quoted Solidity is exact.

Scale (phone / desktop): claim 56 / 96, h2 34 / 44, case headline 30 / 40, finding title 19, body 17, quote 21, code 12.5 / 13.5.

## 7. Spacing and layout

4px base. Micro steps 4, 8, 12, 16 inside rows and exhibits. Macro steps 48, 72, 112 between sections. Content max width 1200px. Gutters 16px on phones, 32px on tablets, 48px on desktop. A 12-column grid on desktop: the hero uses 7/5, exhibits 6/6, and the scores table runs full width.

## 8. Components and libraries

- **Radix Tabs** (`@radix-ui/react-tabs`) for protocol tabs and Run 1 / Run 2. Keyboard arrows and ARIA come built in, which hand-made tabs usually get wrong.
- **Radix Accordion** (`@radix-ui/react-accordion`) for finding rows. Correct button semantics and `aria-expanded`, and closed rows don't render their exhibits, which keeps the 291-finding Uniswap page light.
- **lucide-react** for the verdict, seal and stage icons. Tree-shaken, so only the icons used are shipped.
- **No shadcn/ui or Tailwind.** shadcn's defaults would pull the look back to a stock template, and this app has about ten components. Radix gives the behaviour, and our CSS gives the identity.
- **No syntax-highlighting library for quoted code.** Highlight colours would compete with the verdict colours. Code shows in mono with a line-number gutter taken from the verifier's real line numbers, and that's what readers check.

Components: Header, Footer, VerdictStamp, Tally, ScoreBoard (method by set by run, with bars), FindingList (verdict filter, search, accordion rows), Exhibit (audit and code variants), GateNote, StageList (live progress), EmptyState, ErrorState.

## 9. Motion

Only to explain state: accordion open (150ms height and opacity), progress bar fill, and the active stage pulse in a live run. Everything respects `prefers-reduced-motion`. No count-up numbers.

## 10. Accessibility

AA contrast for every text pair above. Focus ring 2px `--red` with 3px offset. Every stamp has its word. Tally icons are `aria-hidden` next to their words. Live progress is announced through `aria-live="polite"`, errors through `role="alert"`. Touch targets are at least 44px tall.

## 11. States

- **Empty:** no findings for a filter says so and offers to clear the filter.
- **Loading:** a live run shows the stage list with elapsed seconds, and explains that Savant reasons for several minutes.
- **Error:** a plain sentence from the backend with what to do next (check the address, wake the backend, check the key).
- **Unverified:** shown in the row header and in the exhibit, not hidden.

## 12. What we chose not to do

- No dashboard cards grid, charts for decoration or dark crypto neon.
- No terminal styling or dark code panels, even though there is a CLI. Code sits on paper like the rest of the evidence.
- No pill buttons, glow, gradients or blurred shadows.
- No count-up animations.
- No pre-selected "best run". No em dashes in UI copy.
