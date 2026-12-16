"""Assemble the single long-context Holdover request."""

INSTRUCTIONS = """You are Holdover. Above are (1) every public audit report and design document for one DeFi protocol and (2) the verified source code that is deployed onchain right now, one block per contract address, every line numbered.

Task: list EVERY finding raised in the audit reports (all severities, including informational and gas items that change code behaviour), and for each one decide what the DEPLOYED code says today:
- FIXED: the deployed code no longer has the issue.
- STILL LIVE: the deployed code still has the issue exactly as described (including issues the team acknowledged and chose not to fix).
- CHANGED: the code around the issue changed, but the root weakness the auditor named is still present in some form (a partial fix, or a fix that closes one path but leaves the flagged check as it was).
- NOT IN DEPLOYED CODE: the affected code is not part of any deployed contract given here.

Rules:
- Judge only from the deployed source given here, not from the audit's own status label. An audit saying "fixed" is a claim to check, not evidence.
- audit_quote must be copied exactly from the audit text (one or two sentences that name the weakness).
- code_quote must be copied exactly from the deployed source, one to ten consecutive lines WITHOUT the line-number prefix, and must be the code that proves your verdict.
- Every finding must cite the deployed contract address and file path.
- Do not use outside knowledge about later incidents.

Output ONLY a JSON object, no prose before or after:
{"findings":[{"audit":"document id","finding_id":"the audit's own id or section number","title":"...","severity":"as the audit states","audit_status":"as the audit states, e.g. Fixed, Acknowledged, Code Corrected","verdict":"FIXED|STILL LIVE|CHANGED|NOT IN DEPLOYED CODE","address":"0x...","file":"path as given","code_quote":"...","audit_quote":"...","reason":"one or two sentences"}]}"""


def numbered(src):
    return "\n".join(f"{i:>5}| {ln}" for i, ln in enumerate(src.splitlines(), 1))


def build(corpus):
    parts = []
    for d in corpus["documents"]:
        parts.append(f"\n===== DOCUMENT id={d['id']} title=\"{d['title']}\" =====\n{d['text']}")
    for c in corpus["contracts"]:
        parts.append(f"\n===== DEPLOYED CONTRACT {c['contract']} address={c['address']} chain={c['chain']} compiler={c['compiler']} =====")
        for path, src in c["files"].items():
            parts.append(f"\n----- FILE {path} (address {c['address']}) -----\n{numbered(src)}")
    return "".join(parts) + "\n\n" + INSTRUCTIONS
