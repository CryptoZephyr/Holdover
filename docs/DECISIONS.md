# Decisions log

This log records each major choice in Holdover: the options we looked at, the criteria, what we picked and a reference. It's written from what actually happened during the build. Where a choice had no real comparison, it says so instead of making up criteria afterwards.

Three criteria were set at the start, in the build rules, before any tool was picked:

1. $0 stack: free tiers and public data only, with no paid API keys on our side.
2. No secrets on the server. Keys live only in env vars, and a user's SubQ key is never stored.
3. Every claim in the output has to be checkable by a reader.

The contest's judging criteria, especially use of long context, were the fourth fixed point ([rules, section 7](https://subq.ai/contextmax/rules)).

## Reused and new

| Reused (solved parts) | New (built here) |
|---|---|
| SubQ Savant for reasoning ([docs](https://docs.subq.ai)) | The verdict scheme: FIXED, STILL LIVE, CHANGED, NOT IN DEPLOYED CODE |
| Sourcify v2 for verified deployed source ([docs](https://docs.sourcify.dev)) | Import-tree filtering of Sourcify bundles (`pipeline/sourcify.py`) |
| poppler `pdftotext` for audit PDFs | The holdover pass that re-checks FIXED rulings (`pipeline/challenge.py`) |
| Okapi BM25, the standard ranking function, for the baseline | The mechanical quote verifier with line numbers and the overturn gate (`verify.py`, `gate.py`) |
| Next.js, Radix UI, lucide-react, Google fonts via `next/font` | Ground-truth labels for 15 findings across 5 protocols, committed before the held-out runs |
| Python standard library HTTP server | The SSE run log, fetch guards and key scrubbing (`server.py`, `guards.py`) |

## 1. Full context in one Savant request vs retrieval

- Options: one request holding every audit and every deployed file, or retrieval (BM25 top-8 chunks of 40 lines per finding) with the same model.
- Criteria: the contest's use-of-long-context test, and accuracy against hand labels.
- Comparison: a real one. We built the retrieval baseline (`pipeline/baseline.py`) and ran both on 15 labelled findings, twice. Holdover scored 14/15 and 15/15, and retrieval 12/15 both times. Retrieval matched or beat us on the 7 held-out single-location findings. The clear win is cross-file, with K3 CS-SBOLD-001 as the main example. See the README's Evidence section.
- Outcome: full context, one request per protocol. A four-protocol combined request (466K tokens) only reported one protocol's findings, so we don't combine.
- Reference: [contest judging criteria](https://subq.ai/contextmax/rules), `data/scores.json`, `data/scores-r2.json`.

## 2. Sourcify for deployed source

- Options: Sourcify, Etherscan's verified-source API, or a protocol's GitHub repo at a tag.
- Criteria: $0 with no key, the bytecode actually deployed at an address, and multi-chain.
- Comparison: partial. Etherscan needs an API key, which fails criteria 1 and 2 for a public tool. A GitHub tag isn't proof of what's deployed, and that gap is the whole point of the product. Sourcify needs no key and matches source to deployed bytecode. We didn't benchmark coverage between Sourcify and Etherscan.
- Known cost: Sourcify bundles hold stale duplicate files (the Uniswap v4 PoolManager bundle has 179 files, of which 44 are compiled), so we added import-tree filtering.
- Reference: [Sourcify docs](https://docs.sourcify.dev).

## 3. PDF extraction with pdftotext

- Options: pdftotext. No other tool was tried.
- Why: it's free, it's in poppler-utils on any Linux image, and `-layout` keeps the finding tables readable.
- Known cost: two quirks needed fixes. The ABDK Permit2 PDF extracts letter-spaced, so the verifier accepts a whitespace-insensitive match and labels it. Leaked DRAFT watermark lines are stripped.
- Comparison: none. This is an honest gap, and a better extractor might raise the quote-match rate.

## 4. The quote gate

- Options: trust model output, ask the model to self-check, or check quotes mechanically against the source.
- Criteria: criterion 3, every claim checkable.
- Comparison: by reasoning, not measured. Self-checks are still model output. A string match against the cited audit text and the cited file at that address is deterministic.
- Limit, found in use: the gate proves quotes exist, not that the verdict follows from them. On Safe, W4 was ruled CHANGED with a reason that describes STILL LIVE, and it passed.
- Reference: `pipeline/verify.py`, `pipeline/gate.py`.

## 5. The holdover pass

- Options: pass 1 only, or a second pass that re-checks every FIXED ruling against each weak mechanism the auditor named.
- Criteria: catch fixes that block the described attack but leave the flagged check in place.
- How it was chosen: after pass 1 called K3 CS-SBOLD-001 FIXED. That makes the tuned set's 4/4 a biased score, which the README says. The method was then frozen at `4e0f72e`, and held-out labels were committed before any held-out run (`eee7561`, `ea1fbd1`).
- Result: no false flips on held-out FIXED labels in either run.

## 6. Render for the backend, Vercel for the frontend

- Options: Vercel functions for everything, or a separate long-running server.
- Criteria: $0, and a run must survive several minutes. Recorded runs took 281 to 1,125 s.
- Comparison: Vercel functions on the free plan have a maximum duration well under our longest runs ([Vercel limits](https://vercel.com/docs/functions/limitations)). Render's free web service runs a Docker container with no request cap that matters here, and the image can include poppler. The cost is a cold start of about a minute after idle.
- Reference: [Render free tier](https://render.com/docs/free).

## 7. Bring your own key

- Options: a server-side SubQ key, or the user's key sent per run.
- Criteria: criteria 1 and 2.
- Outcome: the user's key is sent once over HTTPS, used for that run, scrubbed from every log and error (`guards.scrub`), and never stored. There was no real alternative under the rules.

## 8. Python standard library server with SSE

- Options: FastAPI or Flask, or the standard library `ThreadingHTTPServer`.
- Criteria: few dependencies to audit, and the pipeline was already stdlib-only.
- Comparison: by reasoning only. Server-sent events stream progress one way, which is all the run log needs, so we didn't add WebSockets.

## 9. Next.js static site, Radix UI and the fonts

- Options: the framework wasn't compared. Next.js was picked by familiarity and because Vercel builds it with no config. That's a fail sign under check 6, and we're stating it plainly.
- Radix Tabs and Accordion: picked for keyboard and screen-reader behaviour out of the box ([Radix accessibility](https://www.radix-ui.com/primitives/docs/overview/accessibility)), over building our own.
- Fonts and colours: Newsreader, Instrument Sans and Fragment Mono, with a 60/30/10 palette. These came after two rejected designs, against criteria written in `docs/DESIGN_SYSTEM.md` (readability of dense data, measured contrast, phone layout). That document lists the alternatives we chose not to use.
