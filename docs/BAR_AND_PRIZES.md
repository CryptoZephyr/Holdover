# Bar and prizes

## Know the bar

Past winners: none to study. Subquadratic launched SubQ in 2026 and Savant in December, and we found no earlier Subquadratic or SubQ contest. The bar is this edition's public entries.

We read 189 public entries before picking the idea. About 30 are whole-repo code audits. None of them reads deployed onchain code, and none takes a protocol's past audit reports as input. We searched all 189 for Etherscan, Sourcify, onchain and verified-source terms. These four are the nearest, and we opened each repo's README:

| Entry | What it does | Proof shown |
|---|---|---|
| [iphoter-kolosov/savant-sweep](https://github.com/iphoter-kolosov/savant-sweep) | Whole-repo audit, one Savant request per repo, every quote verified | 32 production repos, 184.7M tokens, 2,737 of 2,885 quotes verified, 124+ bugs fixed, a paid ablation against a 128K retrieval reader (10 of 30 cross-file defects found), live page, 20 tests |
| [Monksohandshome/savant-squad](https://github.com/Monksohandshome/savant-squad) | Multi-agent smart-contract audit with the whole codebase in context | OpenZeppelin at about 1.25M tokens, and a critical double-mint in Polyester as its proof case. Enters Agent Workflow |
| [IniNama-R/oneshot-repo-audit](https://github.com/IniNama-R/oneshot-repo-audit) | One-call Solidity audit, triaged by SubQ Snap | LoopFi from Code4rena, 104K tokens, scored against the 7 published findings, with costs |
| [segoku916/longctx-audit](https://github.com/segoku916/longctx-audit) | Whole-codebase audit CLI | A usage example only, no scored results |

Where Holdover is stronger:

- It answers a different question: whether past findings are fixed in the code actually deployed, rather than finding new bugs. No other entry joins audit reports to onchain code.
- It scores against labels committed before the runs, includes a held-out set and a retrieval baseline, and repeats the whole run.
- It has a live web app any judge can run, as well as a CLI.

Where Holdover is weaker:

- Size. Our inputs are 45K to 305K tokens, while savant-sweep sends over 2M per request and savant-squad 1.25M. A judge weighing use of long context will notice.
- Proof of long context. Retrieval matched us on the held-out set. Our clear full-context win is one finding, K3, while savant-sweep has a paid ablation over 30 defects.
- Scale of evidence. savant-sweep reports production fixes across 32 repos. We have 15 labels across 5 protocols plus two live runs.

Where Holdover is about the same: quote verification and a reproducible run path.

Can it match the bar? Yes on originality and usefulness, since no one else covers this lane. It's behind on the size of the proof. The honest pitch is the new question and the K3 catch, not raw token count.

## Prize map

Source: [official rules](https://subq.ai/contextmax/rules) and the [contest page](https://subq.ai/contextmax), read on Dec 17, 2026. Each prize is half cash and half SubQ API credits. Each entry can win one prize, and is judged in every category it fits.

Judged prizes are scored on use of long context (ties broken here first), technical execution, usefulness and originality.

| Prize | Amount | What wins it | We enter? | Feature that earns it |
|---|---|---|---|---|
| Grand Prize | $20,000 | Best overall project | Yes | The whole product: a new question, the live app, labelled evidence |
| Best Document Intelligence | $5,000 | Insight across massive information | Yes, primary | Reading audit reports and deployed code together and ruling on every finding |
| Best Coding Application | $5,000 | Repository-scale coding | Yes, secondary | Rulings with verified file and line quotes from the deployed source |
| Best Agent Workflow | $5,000 | Harnesses, multi-agent, long-horizon | No | Two passes plus a gate isn't a multi-agent system, so claiming it would be a token entry |
| Most Viral | $5,000 | Best launch post, reach is one factor | Automatic | The X post. Paid promotion, bought views and bots are disqualified |

Sponsor check: take Savant out and nothing is left. Every ruling comes from a Savant request. That's the only sponsor tool used. We don't use SubQ Snap.

## Submission requirements

An entry is complete only with both the X post and the form, inside the contest period, by Fri Dec 18, 11:59 PM PT (Sat Dec 19, 8:59 AM Lagos).

1. Public repo: it must be public before the post, and stay public until winners are announced in the week of Dec 21.
2. README explains how the project uses Savant. Ours does, in How it works.
3. Third-party code is credited, and its license allows the use.
4. X post from a public account, with the public repo link, a demo video or screenshots, a tag of @subquadratic, and #BuiltWithSavant #contest.
5. Entry form at subq.ai/contextmax, sent after the post. The live form asks for first and last name, email, country of residence, project name, a short description of up to 500 characters, the public repo link and the X post link, plus the 18+ and rules checkbox. The rules also list your X handle and team member names, but the live form has no field for them. Make sure the X handle shows on the post itself.
6. Entrant rules: 18+, eligible country, at most 3 entries.
7. Winners must reply within 5 days of contact and return paperwork within 10 days after that, including a W-8BEN for non-US winners.
