# Holdover

Audited isn't fixed.

Live app: https://holdover-blond.vercel.app · Check a protocol: https://holdover-blond.vercel.app/try · Demo video: https://drive.google.com/file/d/1WOhRsC4TpdfFpXZreXqMdBgC1GaIBTot/view (the run is sped up from a real 162 s run)

![Holdover home page](docs/img/home.png)

## The problem

"Audited by ChainSecurity" gets read as "safe". But an audit is a snapshot. Teams fix findings in ways that block the attack the auditor described while leaving the weak code in place, mark findings "acknowledged" and ship them, and deploy code that has drifted from the audited commit. Users and integrators who deposit on the strength of an audit badge carry that risk, and so do the auditors whose names are on the report.

K3 Capital's sBOLD vault lost about $3.43M on Nov 18 2026. ChainSecurity had flagged the vault's swap balance check as Critical (CS-SBOLD-001) and the report marks it "Code Corrected". The fix added reentrancy guards. The deployed code still has the balance check the auditor named. That isn't a claim that the audit predicted the hack: per K3's post-mortem as reported by [rekt.news](https://rekt.news/k3-capital-rekt/), the attacker used the vault's public `swap()` with a fake input token and a leftover router approval, so the swap counted BOLD arriving without checking that the collateral left. That is the same swap logic, reached by a different route than the reentrancy the audit described. It is a finding that was marked fixed while the weak mechanism stayed live.

What exists today falls short in three ways. Audit reports state their own status labels, and nobody re-checks them against what is deployed. Static analysers check code against generic patterns, not against what a specific auditor said about it. And search-based AI tools retrieve code that looks like the question, so they can show that something is present but not that it's gone.

## The concept

Holdover checks every finding in every public audit of a protocol against the source that is deployed onchain today, and gives each one a ruling with exhibits:

- **FIXED:** the deployed code no longer has the issue.
- **STILL LIVE:** the deployed code still has it, including issues the team acknowledged and kept.
- **CHANGED:** the code around the issue changed, but the weak mechanism the auditor named is still there.
- **NOT IN DEPLOYED CODE:** the affected code isn't in any deployed contract checked.

Each ruling carries the exact audit sentence, the deployed file and lines, and the contract address. A script checks both quotes word for word before the ruling is shown.

## How it works

![A ruling: the audit's sentence beside the deployed lines](docs/img/ruling.png)

1. **Fetch.** `pipeline/sourcify.py` pulls verified source for each address from Sourcify and keeps only the files the compilation target imports. (Bundles hold stale copies: the Uniswap v4 PoolManager bundle has 179 files and three copies of `PoolManager.sol`, and only 44 files are compiled.) `pipeline/documents.py` turns audit PDFs and pages into text.
2. **Full-context pass.** `pipeline/run_case.py` sends every audit and every deployed file, with line numbers, to SubQ Savant (`subq-savant-1.4`, 4M-token context) in one streaming request, and asks for a ruling on every finding. Proving that weak code is gone needs the whole codebase in view, which retrieval can't give.
3. **Holdover pass.** `pipeline/challenge.py` re-reads the same corpus and re-checks every finding pass 1 called FIXED. It lists each weak mechanism the auditor named and quotes what the deployed code does there now. Pass 1 tends to accept a fix once the described attack path is blocked. This pass catches fixes that leave the flagged check in place.
4. **Quote gate.** `pipeline/verify.py` checks every audit quote against the cited audit and every code quote against the cited file at that address, and records the real line numbers. `pipeline/gate.py` lets the holdover pass overturn a FIXED ruling only if its own quotes verify. Otherwise pass 1 stands and the attempt is kept on record.

The web backend (`pipeline/server.py`) and the command line (`bin/holdover`) both call `pipeline/holdover.py`, which runs exactly these steps.

## Use it yourself

You need a SubQ API key first:

1. Go to https://console.subq.ai and sign up or log in.
2. Open the menu, then API Keys, and press Generate new API key. Give it a name and copy the key. You only see it once.

Then run a check:

1. Open https://holdover-blond.vercel.app/try. If it's the first visit in a while, give the backend a minute to wake.
2. Paste the deployed contract addresses and chain id, then upload the audit PDFs or paste their https links.
3. Paste your SubQ API key and press Run Holdover. Progress streams while it runs, usually 3 to 20 minutes depending on audit size and effort. Low effort on a single audit, like Safe below, takes about 4 to 5 minutes. Open any ruling to see its exhibits, and download the JSON.

![The /try form](docs/img/try.png)

No key? The gallery at https://holdover-blond.vercel.app/gallery has saved runs for all six protocols below, two runs each. Open a folder, then a run, to see every finding and its evidence.

![The gallery, one folder per protocol](docs/img/gallery.png)

## Evidence

Everything below comes from files in this repo. Runs are in `data/runs/<case>` (run 1) and `data/runs/<case>-r2` (run 2), and scores are in `data/scores.json` and `data/scores-r2.json`, made by `pipeline/make_scores.py` from the hand labels in `pipeline/ground_truth.json`. The retrieval baseline (`pipeline/baseline.py`) asks the same model about the same findings with only the BM25 top-8 chunks (40 lines each) of deployed source per finding.

### Scores against 15 hand-checked findings

| Set | Holdover (run 1 / run 2) | Pass 1 only (run 1 / run 2) | Retrieval baseline (run 1 / run 2) |
|---|---|---|---|
| Tuned, 4 findings | 4/4 · 4/4 | 3/4 · 3/4 | 2/4 · 2/4 |
| Held-out, 7 findings | 6/7 · 7/7 | 6/7 · 7/7 | 7/7 · 7/7 |
| Held-out cross-file, 4 findings | 4/4 · 4/4 | 4/4 · 4/4 | 3/4 · 3/4 |
| All 15 | 14/15 · 15/15 | 13/15 · 14/15 | 12/15 · 12/15 |

Both runs used the same frozen method, labels, scorer and reasoning effort. Neither run is picked as the better one.

What the scores show, failures included:

- **Only K3 is a clear full-context win.** On K3 CS-SBOLD-001 the fix (a guard) and the surviving weakness (a check in `SwapLogic.sol`) are far apart. Pass 1 called it FIXED in both runs, the holdover pass corrected it to CHANGED in both runs, and the baseline called it STILL LIVE. The tuned set is where the holdover pass was designed, after pass 1 missed K3, so its 4/4 is not an unbiased score.
- **Retrieval matched or beat us on the held-out set.** In run 1 the baseline scored 7/7 against Holdover's 6/7, and in run 2 both scored 7/7. Those findings each sit in one place in the code, so the top-8 chunks hold the answer. With 15 labels, Holdover doesn't beat retrieval on accuracy in general.
- **The one held-out miss flipped between runs.** Morpho 3.5.6 came back CHANGED in run 1 and FIXED (the label) in run 2. The deployed code still subtracts directly but caps the amount with `min()` first, which removes the underflow.
- **The K3 evidence drifted.** In run 2 the main code quote for CS-SBOLD-001 is the reentrancy guard (`sBold.sol` line 146), not the surviving balance check in `SwapLogic.sol` that run 1 cited. The ruling was stable and the quotes verified, but the evidence picked varies.
- **Coverage varies.** On the same Uniswap input, run 1 judged 291 findings and run 2 judged 165. Across all five protocols, run 1 judged 490 findings and run 2 judged 364. One run doesn't reliably list every finding in a large audit set.
- **The holdover pass made no false flips** on held-out FIXED labels (0 of 3 in both runs), and the gate blocked every overturn whose quotes didn't verify (see the table below).
- **On Liquity, the audit's own status labels would also have been right** for every labelled item, so that score shows agreement with the audit, not a catch it missed.
- **One request can't judge everything at once.** A combined run with four protocols in one request (466,468 tokens, `data/runs/combined-all`) only reported K3's 37 findings, so Holdover runs one request per protocol.

### Per-run detail

| Protocol | Tokens read | Time, run 1 / run 2 | Findings judged | Quotes verified | Holdover pass, run 1 / run 2 |
|---|---|---|---|---|---|
| K3 Capital sBOLD | 90,678 | 359 s / 272 s | 37 / 37 | 36 / 37 | 2 overturned of 24 / 2 of 25 |
| Uniswap v4 (high effort) | 267,198 | 1,125 s / 631 s | 291 / 165 | 239 / 129 | 6 overturned, 2 blocked of 155 / 3 overturned, 1 blocked of 82 |
| Morpho Blue | 64,937 | 800 s / 774 s | 55 / 55 | 44 / 44 | 0 of 8 / 0 of 11 |
| Uniswap Permit2 | 45,123 | 991 s / 820 s | 65 / 65 | 50 / 50 | 1 blocked of 35 / 1 overturned of 40 |
| Liquity V2 (WETH branch) | 304,774 | 281 s / 326 s | 42 / 42 | 19 / 19 | 2 overturned of 11 / 3 of 11 |

"Overturned" means the holdover pass changed a FIXED ruling and its quotes verified. "Blocked" means the gate kept pass 1 because they didn't. Liquity's low verified count is expected: 23 of its 42 findings are NOT IN DEPLOYED CODE (zappers and other branches) and cite no deployed code to check.

### Labelled findings, run 1

**Tuned** (the holdover pass was designed on these):

| Finding | Expected | Pass 1 | Holdover | Baseline |
|---|---|---|---|---|
| K3 CS-SBOLD-001 | CHANGED | FIXED ✗ | CHANGED ✓ | STILL LIVE ✗ |
| K3 CS-SBOLD-013 | FIXED | ✓ | ✓ | CHANGED ✗ |
| Uniswap dynamic LP fee event | STILL LIVE | ✓ | ✓ | ✓ |
| Uniswap collectProtocolFees event | STILL LIVE | ✓ | ✓ | ✓ |

**Held-out** (labels committed in `eee7561` before any run on Morpho Blue or Permit2):

| Finding | Expected | Pass 1 | Holdover | Baseline |
|---|---|---|---|---|
| Morpho 3.2.1 IRM not queried at zero borrows | FIXED | ✓ | ✓ | ✓ |
| Morpho 3.5.6 bad-debt underflow by 1 | FIXED | CHANGED ✗ | CHANGED ✗ | ✓ |
| Morpho 3.1.1 token without code | FIXED | ✓ | ✓ | ✓ |
| Morpho 3.1.4 first borrower share inflation | STILL LIVE | ✓ | ✓ | ✓ |
| Permit2 5.1 approval race | STILL LIVE | ✓ | ✓ | ✓ |
| Permit2 6.1 Permit2Lib casting | NOT IN DEPLOYED CODE | ✓ | ✓ | ✓ |
| Permit2 6.2 Permit2Lib CALL | NOT IN DEPLOYED CODE | ✓ | ✓ | ✓ |

**Held-out cross-file** (labels committed in `ea1fbd1` before any Liquity run; three findings have the fix and the code that matters in different contracts):

| Finding | Expected | Pass 1 | Holdover | Baseline |
|---|---|---|---|---|
| CS-BOLD-019 upfront fee can bring troves below MCR | CHANGED | ✓ | ✓ | ✓ |
| CS-BOLD-010 shutdown can be triggered twice | FIXED | ✓ | ✓ | ✓ |
| CS-BOLD-030 out-of-gas may lead to shutdown | FIXED | ✓ | ✓ | ✓ |
| CS-BOLD-008 opening troves can be blocked | FIXED | ✓ | ✓ | NOT IN DEPLOYED CODE ✗ |

Run 2 differs from run 1 only in Morpho 3.5.6, which pass 1 and Holdover got right in run 2. Per-finding run 2 results are in `data/scores-r2.json`.

### Case notes

**K3 Capital sBOLD** (exploited Nov 18 2026, about $3.43M). Vault `0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11`.
- Audits: ChainSecurity and Dedaub.
- ChainSecurity's CS-SBOLD-001 (Critical, marked "Code Corrected") says the BOLD balance-difference check in `SwapLogic._execute()` "can be tricked". The fix added reentrancy guards. The deployed `_execute()` still trusts only the output balance difference.
- Holdover's verdict is CHANGED: the flagged check survived the fix. This is not a claim that the audit predicted the hack. Per the K3 post-mortem as reported by [rekt.news](https://rekt.news/k3-capital-rekt/), the exploit went through the same `swap()` path by a different route: a fake input token and a leftover router approval, not reentrancy.
- Exploit txs: `0xa61572b54e50694bd72ae0f9bef5746dc4c74e66569c173a1a29a85176c92c5c`, `0x915c73684bd3f15e94570fcbe20347947b7a38d994dbffd4c275d6609fee02cb`.

**Uniswap v4** (clean control).
- PoolManager `0x000000000004444c5dc75cB358380D2e3dE08A90` and PositionManager `0xbD216513d74C8cf14cf4747E6AaA6420FF64ee9e`.
- Audits: Spearbit, OpenZeppelin, Trail of Bits, Certora and ABDK on core, Spearbit on periphery, plus the whitepaper.
- Ground truth: two Spearbit findings that Uniswap acknowledged and kept (no event on `updateDynamicLPFee`, no event on `collectProtocolFees`) must come back STILL LIVE.


### Live test on a new protocol: Safe 1.4.1

After the method was frozen, we ran the live site on a protocol it had never seen, with no labels written ahead of time. Inputs: the Safe 1.4.1 singleton `0x41675C099F32341bf84BFc5382aF534df5C7461a` on Ethereum and Ackee Blockchain's Safe 1.4.0 audit PDF, at low effort.

- Run time: 4m 26s in total. Savant read 28,133 tokens and spent 172 s reasoning before it wrote, and the holdover pass took 68 s.
- Coverage: all 11 of the report's findings came back, and all 11 passed the quote check. Each audit status matched the report's own table.
- Verdicts: 7 STILL LIVE, 2 CHANGED, 1 FIXED and 1 NOT IN DEPLOYED CODE. W2, the one finding Safe fixed, came back FIXED with the real `require(handler != address(this), "GS400")` line, and the holdover pass kept it. L1 is about the proxy, which wasn't part of the input, so NOT IN DEPLOYED CODE is right.
- Known miss: W4 (singleton at slot 0) was labelled CHANGED, but its own reason says the layout didn't change, which describes STILL LIVE. Its quotes are real, so the gate passed it. The gate checks that quoted text exists. It doesn't check that the verdict agrees with the reason.
- Run 2 (`data/runs/safe-r2`, from the command line with the same inputs): Savant read 28,063 tokens and took 314 s for pass 1. 10 of 11 verdicts matched run 1, and 9 of 11 findings passed the quote check against 11 of 11 in run 1. W4 differed again: run 2 called it NOT IN DEPLOYED CODE, citing `SafeProxy.sol`, which wasn't part of the input. Both runs missed the right answer, STILL LIVE.

## Rerun it yourself

The method was frozen at commit `4e0f72e` (prompts, holdover pass, quote gate). Held-out labels went in before their runs: `eee7561` for Morpho Blue and Permit2, `ea1fbd1` for Liquity V2. Check the order with `git log --oneline`. Run 2 was added in `af1c4fd`. Later commits moved the holdover pass into a function (`challenge.holdover_pass`) and let `savant.run` take the key as an argument so the web backend and CLI share it. The prompt text, verdict rules and gate didn't change.

Two scoring fixes came after the first scores and are applied to both runs: the scorer now matches the exact audit and finding id before a keyword fallback (it had matched Morpho 3.5.3 for 3.5.6), and the verifier accepts an audit quote ignoring whitespace when a PDF extracts letter-spaced, as the ABDK Permit2 report does. Such matches are labelled in the results.

Requirements: Python 3.11+ with `pdftotext` (poppler-utils), Node 20+, and a SubQ API key. The pipeline uses only the Python standard library.

```bash
export SUBQ_API_KEY=...                                  # from console.subq.ai, never commit it
cd pipeline
python3 build_corpus.py k3-sbold                          # fetch code and audits listed in cases.json
python3 run_case.py --effort=low k3-sbold k3-sbold        # pass 1
python3 challenge.py k3-sbold k3-sbold                    # holdover pass and quote gate
python3 baseline.py k3-sbold                              # retrieval baseline
python3 make_scores.py                                    # scores against ground_truth.json
cd .. && ./run2.sh                                         # all five cases again into *-r2
npm test                                                  # 28 Python tests
```

## Command line

```bash
export SUBQ_API_KEY=...            # from console.subq.ai, never commit it
bin/holdover 0x000000000022D473030F116dDEE9F6B43aC78BA3 \
  --audits "https://raw.githubusercontent.com/Uniswap/permit2/main/audits/Chainsecurity%20Audit.pdf" \
  --chain 1 --effort low --out permit2.json
```

It prints one line per finding (verdict, gate status, audit id, title, deployed file and line) and saves the full result as JSON. `--audits` takes local PDF, HTML or text files and https links.

### Web app locally

```bash
PORT=8000 python3 pipeline/server.py                          # backend
NEXT_PUBLIC_HOLDOVER_API=http://localhost:8000 npm run dev    # frontend, open /try
```

## Security

The web form sends the key to the backend with the run, as part of the request body. The backend:

- uses it only in the Authorization header of that run's two Savant requests, and drops it when the run ends;
- never writes it to disk or logs: the request log holds only method, path and status, and every progress message, error and log line goes through `guards.scrub`, which removes the key and anything shaped like a bearer token;
- maps SubQ's 401/403 to a plain "key rejected" message.

Link fetches are guarded in `pipeline/guards.py`: https on port 443 only, every resolved address must be public (no private, loopback, link-local, metadata or reserved ranges), each redirect is checked again, 20 MB cap, 30 second timeout. Other limits: 6 contracts, 12 documents, 6M characters of prompt, 64 MB request body, 2 runs at a time. Contracts must be verified on Sourcify. Known gap: the address check runs before the connection, so a DNS answer that changes between the check and the connect isn't caught.

The tests in `pipeline/tests/test_web.py` cover key scrubbing, the fetch guards, input errors and a full mocked run through the HTTP server (Sourcify and Savant mocked), including the gate blocking an unverified overturn and the key never appearing in responses or logs.


## Limits

- Rulings are model output. A verified quote proves the text exists in the audit and the deployed code, not that the ruling is right. Read the exhibits.
- The labelled set is small: 15 hand-checked findings across 5 protocols, 11 of them held out. It can't show a general accuracy edge over retrieval, and it doesn't.
- Runs vary: one ruling flipped between runs, coverage on Uniswap fell from 291 to 165 findings, and the K3 evidence quote changed.
- Savant reasons for about 3 to 20 minutes per run, and long streams sometimes drop and need a retry.
- Only contracts verified on Sourcify are supported, and you supply the audits.

## What we chose not to build

- Automatic audit discovery. Finding every audit of a protocol reliably isn't solved, so the user provides them.
- A hosted key. Each run uses the visitor's own SubQ key, so the demo can't run up a bill or break when a promo ends.
- Accounts, saved history or a database. Results download as JSON.
- Bytecode-level checks. Holdover compares against verified source, not decompiled bytecode.
- Claims beyond the labels. No accuracy figure is quoted beyond the 15 labelled findings.

## Credits

SubQ Savant, Sourcify, poppler (`pdftotext`), Next.js, Radix UI, lucide-react, and Newsreader, Instrument Sans and Fragment Mono under their own licenses.

## Design

The interface follows `docs/DESIGN_SYSTEM.md`: a case file where each ruling is an ink stamp with its word, icon and colour, and each finding opens into the audit sentence beside a code card of the deployed lines. The home page shows the scores and the K3 case, `/gallery` holds one folder per protocol, `/gallery/<protocol>/run/<n>` shows every finding of one run, and `/try` runs a live check.

## Deploy

Currently live: the web app on Vercel at https://holdover-blond.vercel.app and the backend on Render at https://holdover-api.onrender.com (`/health`). To deploy your own copy:

The web app redeploys on Vercel on every push to main. The backend has auto-deploy off, so redeploy it by hand from the Render dashboard. The backend goes on Render because a run can stream for 20 minutes, longer than Vercel functions allow.

1. Render: New, Blueprint, pick this repo. `render.yaml` builds the `Dockerfile` (Python plus poppler) as a free web service with `/health` as the health check. Set `ALLOWED_ORIGINS` to the Vercel URL. A free instance sleeps when idle and takes about a minute to wake, so open `/health` before a demo.
2. Vercel: import the repo as a Next.js project and set `NEXT_PUBLIC_HOLDOVER_API` to the Render URL, for example `https://holdover-api.onrender.com`. Redeploy after changing it.
3. Check: open `/try`, run a small case such as Permit2 with the ChainSecurity link above.

## License

MIT. Audit reports belong to their authors and aren't stored in this repo. `build_corpus.py` downloads them from their public URLs.
