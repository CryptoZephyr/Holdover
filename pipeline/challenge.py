"""Pass 2, the holdover pass. Pass 1 tends to accept a fix once the attack path
the auditor described is blocked. This pass re-reads the same full corpus (same
prefix, so the input is served from cache) and, for every finding pass 1 called
FIXED, lists each weak mechanism the auditor NAMED (a check, a calculation, an
approval) and quotes what the deployed code does there today."""
import json, os, sys, time
import gate, prompt, savant, verify

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")

TASK = """HOLDOVER PASS. An earlier reader marked the findings below FIXED. Audit fixes often block the one attack path the auditor described while leaving the weak mechanism the auditor named in place. Re-check each one against the deployed code above.

For each finding:
1. List every specific mechanism the audit text names as weak or trickable (for example "the balance check in X", "the rounding in Y", "the approval to Z"), not only the attack path.
2. For each mechanism, quote the deployed code that implements it today (exact lines, no line-number prefix) and say whether it is unchanged, changed, or removed.
3. Verdict: FIXED only if every named weak mechanism was changed or removed, or the finding was purely about the attack path and that path is closed. CHANGED if the described path is blocked but a named weak mechanism is still exactly as the auditor described it. STILL LIVE if nothing relevant changed.

Findings to re-check:
{items}

Output ONLY JSON: {{"findings":[{{"audit":"...","finding_id":"...","verdict":"FIXED|CHANGED|STILL LIVE","mechanisms":[{{"named_in_audit":"exact audit words","status":"unchanged|changed|removed","file":"...","code_quote":"..."}}],"address":"0x...","file":"file of the main surviving or fixing code","code_quote":"main proving lines","audit_quote":"exact audit sentence naming the weak mechanism","reason":"one or two sentences"}}]}}"""


def holdover_pass(res, merged, effort="low", log_dir=None, key=None, progress=None):
    """Run the holdover pass on a pass-1 result in place, then apply the gate."""
    fixed = [f for f in res["findings"] if f["verdict"] == "FIXED"]
    if not fixed:
        res["meta"]["pass2"] = {"rechecked": 0, "overturned": 0, "overturned_confirmed": 0, "overturned_unconfirmed": 0}
        return res["meta"]["pass2"]
    items = "\n".join(f"- {f['audit']} {f['finding_id']} \"{f['title']}\" (audit status: {f.get('audit_status')})" for f in fixed)
    p = prompt.build(merged).rsplit(prompt.INSTRUCTIONS, 1)[0] + TASK.format(items=items)
    log = os.path.join(log_dir, "stream-pass2.jsonl") if log_dir else None
    r = savant.run(p, log, effort, progress=progress, key=key)
    if log_dir:
        open(os.path.join(log_dir, "content-pass2.txt"), "w").write(r["content"])
    out = savant.parse_json(r["content"])["findings"]
    by_id = {(f["audit"], f["finding_id"]): f for f in out}
    changed = 0
    for f in res["findings"]:
        c = by_id.get((f["audit"], f["finding_id"]))
        if not c or f["verdict"] != "FIXED":
            continue
        f["pass1"] = {k: f[k] for k in ("verdict", "file", "code_quote", "audit_quote", "reason")}
        f["pass1_check"] = f["check"]
        f["mechanisms"] = c.get("mechanisms", [])
        if c["verdict"] != "FIXED":
            changed += 1
            for k in ("verdict", "file", "code_quote", "audit_quote", "reason"):
                if c.get(k):
                    f[k] = c[k]
            f["address"] = c.get("address") or f["address"]
            f["check"] = verify.check(f, merged)
        for m in f["mechanisms"]:
            m["check"] = verify.check({"audit": f["audit"], "audit_quote": m.get("named_in_audit", ""), "address": f["address"],
                                       "file": m.get("file", ""), "code_quote": m.get("code_quote", "")}, merged)
    meta = {k: r[k] for k in ("usage", "latency_s", "first_content_s", "effort", "events", "timeline")}
    meta.update(rechecked=len(fixed), overturned=changed, run_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))
    res["meta"]["pass2"] = meta
    gate.apply(res)
    res["meta"]["verified"] = sum(f["check"]["verified"] for f in res["findings"])
    return meta


def main(run_name, case_ids, effort="low"):
    corpora = [json.load(open(os.path.join(DATA, c, "corpus.json"))) for c in case_ids]
    merged = {"documents": [d for c in corpora for d in c["documents"]],
              "contracts": [k for c in corpora for k in c["contracts"]]}
    run_dir = os.path.join(DATA, "runs", run_name)
    res = json.load(open(os.path.join(run_dir, "result.json")))
    meta = holdover_pass(res, merged, effort, log_dir=run_dir)
    json.dump(res, open(os.path.join(run_dir, "result.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in meta.items() if k != "timeline"}, indent=1))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
