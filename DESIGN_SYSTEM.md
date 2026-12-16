# Holdover design system

Holdover reads like an auditor's ledger: paper, ink and a stamp per finding. The palette is its own and is not shared with earlier builds.

## Colour

| Token | Hex | Use |
|---|---|---|
| paper | #F3EFE6 | page background |
| sheet | #FBF9F4 | cards and tables |
| ink | #1C1B19 | body text |
| ink-soft | #5E5A52 | secondary text, captions |
| rule | #D9D2C3 | borders and table rules |
| live | #B3261E | STILL LIVE stamp |
| changed | #A15C07 | CHANGED stamp |
| fixed | #2F6B3F | FIXED stamp |
| absent | #5B6470 | NOT IN DEPLOYED CODE stamp |
| link | #1F4E8C | links |

Verdict colours always come with the verdict word, so colour is never the only signal. All stamp colours pass WCAG AA (4.5:1) on sheet.

## Type

- Text: system UI stack (`ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto`), 16px base, 1.55 line height.
- Code and addresses: `ui-monospace, SFMono-Regular, Menlo, Consolas`, 13px.
- Headline: 40px / 700 on desktop, 30px on phones.

## Components

- Stamp: uppercase verdict word, 1.5px border in the verdict colour, 4px radius, letter spacing 0.06em.
- Evidence card: audit quote on the left, deployed code on the right; stacks on phones. Each quote shows a check mark only when the verifier found it verbatim.
- Progress replay: a thin bar plus elapsed seconds and event count, replayed from the saved stream log.

## Spacing and layout

4px base unit. Content width 1080px. Cards use 16px padding, 8px radius, 1px rule border, no shadows.
