# Holdover

Audited isn't fixed.

Holdover reads every public audit of a DeFi protocol together with the source code that is actually deployed onchain, in one SubQ Savant request. For each audit finding it gives a verdict:

- **FIXED**: the deployed code no longer has the issue.
- **STILL LIVE**: the deployed code still has it, including issues the team acknowledged and kept.
- **CHANGED**: the code around the issue changed, but the weak mechanism the auditor named is still there.
- **NOT IN DEPLOYED CODE**: the affected code isn't in any deployed contract checked.

Each verdict comes with an exact audit quote, the deployed file and lines, and the contract address. Every quote is checked word for word by code before it is shown.

Built for the Subquadratic Contextmaxxing Competition. #BuiltWithSavant

There are three ways to use it:

- **Check your protocol** (`/try` on the web app): paste contract addresses and a chain id, upload audit PDFs or paste https links, and bring your own SubQ key. Progress streams live and the results table can be downloaded as JSON.
- **Gallery** (the home page): saved runs for K3, Uniswap v4, Morpho Blue, Permit2 and Liquity V2, both repeat runs each, readable without a key.
- **Command line**: `bin/holdover 0x... --audits report.pdf https://...`, the same code as the web backend.

## Why it needs long context

"Audited by X" gets read as "safe", but audit reports, repos and deployed bytecode drift apart. To say a finding is fixed you have to show the weak code is gone from every deployed contract, and to say it's still live you have to find it wherever it moved. Retrieval only returns code that looks like the query, so it can't prove that something is absent. Holdover puts every audit and every deployed source file in one Savant request (up to 4M tokens) and asks for a verdict on every finding at once.

## How it works

1. **Deployed source.** `pipeline/sourcify.py` pulls the verified source for each address from Sourcify (free, no key). It follows the compilation target's import tree, because Sourcify bundles can hold stale duplicate files. The Uniswap v4 PoolManager bundle has 179 files and three different copies of `PoolManager.sol`, and only 44 of those files are compiled.
2. **Audits.** `pipeline/documents.py` downloads each audit PDF or web page, extracts text with `pdftotext`, and strips leaked DRAFT watermark letters.
3. **Pass 1.** `pipeline/run_case.py` sends one streaming request to `subq-savant-1.4` holding every audit and every deployed file (with line numbers), and asks for a verdict on every finding.
4. **Holdover pass.** `pipeline/challenge.py` re-reads the same corpus and re-checks every finding pass 1 called FIXED. It lists each weak mechanism the auditor named and quotes what the deployed code does there today. Pass 1 tends to accept a fix once the described attack path is blocked. This pass catches fixes that block the path but leave the flagged check in place.
5. **Verification.** `pipeline/verify.py` checks that every audit quote appears verbatim in the cited audit, and that every code quote appears verbatim in the cited deployed file at that address. It records the real line numbers.
6. **Baseline.** `pipeline/baseline.py` asks the same model about the same findings, but gives it only the BM25 top-8 chunks (40 lines each) of deployed source per finding.
7. **Scoring.** `pipeline/score.py` and `pipeline/make_scores.py` score both against hand-checked ground truth in `pipeline/ground_truth.json`.

## Cases

**K3 Capital sBOLD** (exploited Nov 18 2026, about $3.43M). Vault `0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11`.
- Audits: ChainSecurity and Dedaub.
- ChainSecurity's CS-SBOLD-001 (Critical, marked "Code Corrected") says the BOLD balance-difference check in `SwapLogic._execute()` "can be tricked". The fix added reentrancy guards. The deployed `_execute()` still trusts only the output balance difference.
- Holdover's verdict is CHANGED: the flagged check survived the fix. This is not a claim that the audit predicted the hack. Per the K3 post-mortem as reported by rekt.news, the exploit used a different route through the same swap logic.
- Exploit txs: `0xa61572b54e50694bd72ae0f9bef5746dc4c74e66569c173a1a29a85176c92c5c`, `0x915c73684bd3f15e94570fcbe20347947b7a38d994dbffd4c275d6609fee02cb`.

**Uniswap v4** (clean control).
- PoolManager `0x000000000004444c5dc75cB358380D2e3dE08A90` and PositionManager `0xbD216513d74C8cf14cf4747E6AaA6420FF64ee9e`.
- Audits: Spearbit, OpenZeppelin, Trail of Bits, Certora and ABDK on core, Spearbit on periphery, plus the whitepaper.
- Ground truth: two Spearbit findings that Uniswap acknowledged and kept (no event on `updateDynamicLPFee`, no event on `collectProtocolFees`) must come back STILL LIVE.

## Frozen method

The prompts, holdover pass and verification gate were frozen at commit `4e0f72e`. The web version moved the holdover pass into a function (`challenge.holdover_pass`) and lets `savant.run` take the key as an argument, so the backend and CLI call the same code. The prompt text, verdict rules and gate logic didn't change. The held-out labels for Morpho Blue and Permit2 in `pipeline/ground_truth.json` (`"set": "heldout"`) were committed before any Savant run on those protocols. Check the commit order with `git log`.

## Results

All runs are saved in `data/runs`. Pass 1 used low reasoning effort, except Uniswap, which used high.

| | K3 Capital sBOLD | Uniswap v4 | Morpho Blue | Permit2 |
|---|---|---|---|---|
| Set | tuned | tuned | held-out | held-out |
| Pass 1 input | 90,678 tokens | 267,198 tokens | 64,937 tokens | 45,123 tokens |
| Pass 1 time | 358 s | 1,125 s | 800 s | 991 s |
| Findings judged | 37 | 291 | 55 | 65 |
| Quotes verified | 36 | 239 | 44 | 50 |
| Holdover pass | 24 re-checked, 2 overturned | 155 re-checked, 8 overturned, 2 blocked by the gate | 8 re-checked, 0 overturned | 35 re-checked, 1 overturned, blocked by the gate |

### Ground truth

**Tuned set** (4 findings; the holdover pass was designed here):

| Finding | Expected | Pass 1 | Pass 1 + holdover pass | Retrieval baseline |
|---|---|---|---|---|
| K3 CS-SBOLD-001 | CHANGED | FIXED ✗ | CHANGED ✓ | STILL LIVE ✗ |
| K3 CS-SBOLD-013 | FIXED | ✓ | ✓ | CHANGED ✗ |
| Uniswap dynamic LP fee event | STILL LIVE | ✓ | ✓ | ✓ |
| Uniswap collectProtocolFees event | STILL LIVE | ✓ | ✓ | ✓ |
| Score | | 3/4 | 4/4 | 2/4 |

**Held-out set** (7 findings, labelled and committed in `eee7561` before any run, method frozen at `4e0f72e`):

| Finding | Expected | Pass 1 | Pass 1 + holdover pass | Retrieval baseline |
|---|---|---|---|---|
| Morpho 3.2.1 IRM not queried at zero borrows | FIXED | ✓ | ✓ | ✓ |
| Morpho 3.5.6 bad-debt underflow by 1 | FIXED | CHANGED ✗ | CHANGED ✗ | ✓ |
| Morpho 3.1.1 token without code | FIXED | ✓ | ✓ | ✓ |
| Morpho 3.1.4 first borrower share inflation | STILL LIVE | ✓ | ✓ | ✓ |
| Permit2 5.1 approval race | STILL LIVE | ✓ | ✓ | ✓ |
| Permit2 6.1 Permit2Lib casting | NOT IN DEPLOYED CODE | ✓ | ✓ | ✓ |
| Permit2 6.2 Permit2Lib CALL | NOT IN DEPLOYED CODE | ✓ | ✓ | ✓ |
| Score | | 6/7 | 6/7 | 7/7 |

**Held-out cross-file set** (Liquity V2 WETH branch: BorrowerOperations `0x372abd1810eaf23cb9d941bbe7596dfb2c46bc65`, WETHPriceFeed `0xcc5f8102eb670c89a4a3c567c13851260303c24f`, TroveManager `0x7bcb64b2c9206a5b699ed43363f6f98d4776cf5a`, with ChainSecurity's Liquity Bold audit). I picked this case because three of its findings have the fix and the code that matters in different places. The labels were committed in `ea1fbd1` before any run, with the method still frozen at `4e0f72e`.

| Finding | Expected | Pass 1 | Pass 1 + holdover pass | Retrieval baseline |
|---|---|---|---|---|
| CS-BOLD-019 upfront fee can bring troves below MCR (cross-file) | CHANGED | ✓ | ✓ | ✓ |
| CS-BOLD-010 shutdown can be triggered twice (cross-file) | FIXED | ✓ | ✓ | ✓ |
| CS-BOLD-030 out-of-gas may lead to shutdown (cross-file) | FIXED | ✓ | ✓ | ✓ |
| CS-BOLD-008 opening troves can be blocked | FIXED | ✓ | ✓ | NOT IN DEPLOYED CODE ✗ |
| Score | | 4/4 | 4/4 | 3/4 |

- CS-BOLD-019 is the K3 shape. The audit marks it partially corrected: the BCR buffer was added where troves join or adjust a batch, but `setBatchManagerAnnualInterestRate`, the function the auditor named, still has only a TCR check.
- Liquity pass 1 read 304,774 tokens in 281 s and judged 42 findings. 19 quotes verified. The other 23 are NOT IN DEPLOYED CODE findings (zappers and other branches), which cite no deployed address, so there's nothing to check.
- The holdover pass overturned 2 Liquity verdicts and the gate kept both. Neither is in the labelled set.
- The baseline's one miss: it judged trove-id hashing absent from the retrieved chunks and called the finding NOT IN DEPLOYED CODE.
- The first baseline attempt was cut by a connection reset and re-run.
- On this case, the audit's own status labels would also have given the right answer for every item, so the score shows agreement with the audit, not a catch the audit missed.

### Repeat run

Savant's answers vary from run to run, so every protocol was run a second time with the same frozen method, labels and scorer, at the same reasoning effort as run 1. Both runs are reported. Neither is picked as the better one. Run 2 results are in `data/runs/*-r2` and `data/scores-r2.json`.

| Set | Pass 1 (run 1 / run 2) | Pass 1 + holdover pass (run 1 / run 2) | Retrieval baseline (run 1 / run 2) |
|---|---|---|---|
| Tuned (4) | 3/4 · 3/4 | 4/4 · 4/4 | 2/4 · 2/4 |
| Held-out (7) | 6/7 · 7/7 | 6/7 · 7/7 | 7/7 · 7/7 |
| Cross-file (4) | 4/4 · 4/4 | 4/4 · 4/4 | 3/4 · 3/4 |
| All 15 | 13/15 · 14/15 | 14/15 · 15/15 | 12/15 · 12/15 |

- K3 CS-SBOLD-001 held in run 2. Pass 1 again said FIXED, and the holdover pass again said CHANGED with verified quotes. In run 2, its main code quote is the reentrancy guard (`sBold.sol` line 146), not the surviving balance check in `SwapLogic.sol`. The verdict is stable, but the evidence it picks varies.
- The only label that flipped between runs is Morpho 3.5.6: CHANGED in run 1, FIXED (the label) in run 2.
- Coverage varies too. Uniswap run 2 judged 165 findings, against 291 in run 1. That's the same input, so one run doesn't reliably list every finding in a large audit set.
- Run 2 needed one automatic retry each for Morpho and Permit2 after connection resets.

What this shows, plainly:
- On the held-out set, the retrieval baseline did as well as or better than full context (7/7 against 6/7). These findings each sit in one place in the code, so the top-8 chunks hold the answer. Full context earned its keep only on the K3 case, where the fix (a guard in one file) and the surviving weakness (a check in another file) are far apart. With this little data, Holdover doesn't beat retrieval on accuracy in general.
- What full context adds is coverage. One request lists and judges every finding in every audit (448 findings across four protocols), including findings nobody thought to ask about. The baseline only answers the questions you give it, one finding at a time.
- The holdover pass made no false flips on the held-out FIXED labels (0 of 3), and its one held-out overturn was blocked by the verification gate.
- The Morpho 3.5.6 miss: the audit flagged a direct subtraction that could underflow by 1. The deployed code still subtracts directly, but caps the amount with `min()` first, which removes the underflow. Holdover called that CHANGED. Our label says FIXED.
- A combined run with all four protocols in one request (466,468 tokens, 291 s) only reported K3's 37 findings, the first protocol in the input, and skipped the rest. One request can read about 470K tokens, but it won't judge 450 findings in a single answer, so Holdover runs one request per protocol.
- Total input across the four per-protocol runs is about 468K tokens, under the 1M+ some other entries use.

Fixes made after scoring (no model calls, disclosed here):
- The scorer's keyword match could pick the wrong finding (it matched Morpho 3.5.3 for 3.5.6). It now requires the same audit and tries the exact finding id first. Scores above use the fixed scorer.
- The ABDK Permit2 PDF extracts as letter-spaced text ("C V F - 4 8"), so correct quotes failed the check (4 of 65 verified). The verifier now also accepts an exact match with all whitespace removed, shown in the app as "found (ignoring PDF letter spacing)". Permit2 then verifies 50 of 65.

Two streams were cut by a connection reset (K3 at high effort, Morpho pass 1). Both were re-run at low effort, and the cut logs are kept.

## Run it

Requirements: Python 3.11+, `pdftotext` (poppler-utils), Node 20+. The backend and CLI use only the Python standard library.

### Command line

```bash
export SUBQ_API_KEY=...            # from console.subq.ai, never commit it
bin/holdover 0x000000000022D473030F116dDEE9F6B43aC78BA3 \
  --audits "https://raw.githubusercontent.com/Uniswap/permit2/main/audits/Chainsecurity%20Audit.pdf" \
  --chain 1 --effort low --out permit2.json
```

It prints one line per finding (verdict, gate status, audit id, title, deployed file and line) and saves the full result as JSON. `--audits` takes local PDF, HTML or text files and https links.

### Web app locally

```bash
PORT=8000 python3 pipeline/server.py                   # backend
NEXT_PUBLIC_HOLDOVER_API=http://localhost:8000 npm run dev   # frontend, open /try
npm test                                               # all Python tests
```

### Reproduce the saved runs and scores

```bash
cd pipeline
python3 build_corpus.py k3-sbold uniswap-v4
python3 run_case.py --effort=low k3-sbold k3-sbold     # pass 1, about 6 minutes
python3 challenge.py k3-sbold k3-sbold                 # holdover pass
python3 baseline.py k3-sbold                           # retrieval baseline
python3 make_scores.py
```

`run2.sh` reruns all five cases into `*-r2` folders for the repeat test.

## Backend and your SubQ key

The web form sends the key to the backend with the run, as part of the request body. The backend:

- uses it only in the Authorization header of that run's two Savant requests, and drops it when the run ends;
- never writes it to disk or logs: the request log holds only method, path and status, and every progress message, error and log line goes through `guards.scrub`, which removes the key and anything shaped like a bearer token;
- maps SubQ's 401/403 to a plain "key rejected" message.

Link fetches are guarded in `pipeline/guards.py`: https on port 443 only, every resolved address must be public (no private, loopback, link-local, metadata or reserved ranges), each redirect is checked again, 20 MB cap, 30 second timeout. Other limits: 6 contracts, 12 documents, 6M characters of prompt, 64 MB request body, 2 runs at a time. Contracts must be verified on Sourcify. Known gap: the address check runs before the connection, so a DNS answer that changes between the check and the connect isn't caught.

The tests in `pipeline/tests/test_web.py` cover key scrubbing, the fetch guards, input errors and a full mocked run through the HTTP server (Sourcify and Savant mocked), including the gate blocking an unverified overturn and the key never appearing in responses or logs.

## Deploy

Deploys are manual. The backend goes on Render because a run streams for 5 to 15 minutes, longer than Vercel functions allow.

1. Render: New, Blueprint, pick this repo. `render.yaml` builds the `Dockerfile` (Python plus poppler) as a free web service with `/health` as the health check. Set `ALLOWED_ORIGINS` to the Vercel URL. A free instance sleeps when idle and takes about a minute to wake, so open `/health` before a demo.
2. Vercel: import the repo as a Next.js project and set `NEXT_PUBLIC_HOLDOVER_API` to the Render URL, for example `https://holdover-api.onrender.com`. Redeploy after changing it.
3. Check: open `/try`, run a small case such as Permit2 with the ChainSecurity link above.

## Limits

- Verdicts are model output. A verified quote proves the text exists, not that the verdict is right, so read the evidence.
- Savant reasons for 5 to 20 minutes per run. The gallery replays recorded progress. Live checks on `/try` take that long too.
- Holdover doesn't find audits for you. Finding every audit of a protocol automatically isn't solved, so you give it the reports.
- The ground truth is small: 11 hand-checked findings across 4 protocols, 7 of them held out.
- Only Sourcify-verified contracts are supported for now.

## License

MIT. Audit reports belong to their authors and aren't stored in this repo. `build_corpus.py` downloads them from their public URLs.
