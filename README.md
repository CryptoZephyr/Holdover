# Holdover

Audited isn't fixed.

Holdover reads every public audit of a DeFi protocol together with the source code that is actually deployed onchain, in one SubQ Savant request. For each audit finding it gives a verdict:

- **FIXED**: the deployed code no longer has the issue.
- **STILL LIVE**: the deployed code still has it, including issues the team acknowledged and kept.
- **CHANGED**: the code around the issue changed, but the weak mechanism the auditor named is still there.
- **NOT IN DEPLOYED CODE**: the affected code isn't in any deployed contract checked.

Each verdict comes with an exact audit quote, the deployed file and lines, and the contract address. Every quote is checked word for word by code before it is shown.

Built for the Subquadratic Contextmaxxing Competition. #BuiltWithSavant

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

The prompts, holdover pass and verification gate were frozen at commit `4e0f72e`. The held-out labels for Morpho Blue and Permit2 in `pipeline/ground_truth.json` (`"set": "heldout"`) were committed before any Savant run on those protocols. Check the commit order with `git log`.

## Results

| | K3 Capital sBOLD | Uniswap v4 |
|---|---|---|
| Pass 1 input | 90,678 tokens | 267,198 tokens |
| Pass 1 time | 358 s (low effort) | 1,125 s (high effort) |
| Findings judged | 37 | 291 |
| Quotes verified verbatim | 36 of 37 | 236 of 291 |
| Final verdicts | 11 STILL LIVE, 4 CHANGED, 22 FIXED | 91 STILL LIVE, 27 CHANGED, 149 FIXED, 24 not deployed |
| Holdover pass | 24 FIXED re-checked, 2 overturned | 155 FIXED re-checked, 6 overturned, 2 blocked by the verification gate |

Ground truth (4 hand-checked findings):

| Finding | Expected | Pass 1 | Pass 1 + holdover pass | Retrieval baseline |
|---|---|---|---|---|
| K3 CS-SBOLD-001 | CHANGED | FIXED ✗ | CHANGED ✓ | STILL LIVE ✗ |
| K3 CS-SBOLD-013 | FIXED | FIXED ✓ | FIXED ✓ | CHANGED ✗ |
| Uniswap dynamic LP fee event | STILL LIVE | ✓ | ✓ | ✓ |
| Uniswap collectProtocolFees event | STILL LIVE | ✓ | ✓ | ✓ |
| Score | | 3/4 | 4/4 | 2/4 |

What these numbers show and don't show:
- Pass 1 marked the K3 headline finding FIXED, because the reentrancy path the audit described is closed. The holdover pass was written after that miss, so its 4/4 is tuned on this set and isn't an independent result.
- On Uniswap, the holdover pass overturned 8 of 155 FIXED verdicts. One I checked by hand is right: OpenZeppelin N-11 (state variable visibility) is marked resolved, but deployed `CurrencyReserves.sol` line 11 still declares `bytes32 constant RESERVES_OF_SLOT` with no visibility. Two cited code that isn't deployed. The verification gate now blocks any overturn whose own quotes don't verify, so those two keep their pass 1 verdict.
- The baseline sees about 4K tokens per finding. It failed both K3 items: it couldn't see that the guard exists elsewhere, and it misread a fixed override as a partial fix.
- 55 Uniswap quotes didn't verify, mostly audit quotes that the PDF layout broke across columns. Those findings are shown with a ✗ mark, not hidden.

Raw model output for every run is in `data/runs/*/content*.txt`, and parsed, verified results are in `data/runs/*/result.json`.

## Run it

Requirements: Python 3.11+, `pdftotext` (poppler-utils), Node 20+.

```bash
export SUBQ_API_KEY=...            # from console.subq.ai, never commit it
cd pipeline
python3 build_corpus.py k3-sbold uniswap-v4
python3 run_case.py --effort=low k3-sbold k3-sbold     # pass 1, about 6 minutes
python3 challenge.py k3-sbold k3-sbold                 # holdover pass
python3 baseline.py k3-sbold                           # retrieval baseline
python3 make_scores.py
cd .. && npm install && npm run dev                    # the results page
npm test                                               # pipeline unit tests
```

To check another protocol, add it to `pipeline/cases.json` with its chain id, addresses and audit URLs.

## Limits

- Verdicts are model output. A verified quote proves the text exists, not that the verdict is right, so read the evidence.
- Savant reasons for 5 to 20 minutes per run. The web page shows saved runs and replays their recorded progress instead of calling the API live.
- The ground truth is small: 4 hand-checked findings across 2 protocols. The holdover pass was written after pass 1 missed the K3 headline finding, so its score on this set is tuned, not independent. The Uniswap holdover pass shows whether it over-flips real fixes.
- A stream once dropped with a connection reset after about 8 minutes at high effort. The pipeline saves the stream log, so a failed run can be inspected and re-run.
- Only Sourcify-verified contracts are supported for now.

## License

MIT. Audit reports belong to their authors and aren't stored in this repo. `build_corpus.py` downloads them from their public URLs.
