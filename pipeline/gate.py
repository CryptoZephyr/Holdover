"""Verification gate: the holdover pass may only overturn a pass-1 FIXED verdict
when its own new evidence passes the quote check. Otherwise pass 1 stands and
the challenge is kept on record as unconfirmed."""
import json, sys


def apply(res):
    kept = 0
    for f in res["findings"]:
        p1 = f.get("pass1")
        if not p1 or f["verdict"] == "FIXED" or f.get("challenge_unconfirmed"):
            continue
        if not f["check"]["verified"]:
            f["challenge_unconfirmed"] = {k: f[k] for k in ("verdict", "file", "code_quote", "reason")}
            for k in ("verdict", "file", "code_quote", "audit_quote", "reason"):
                f[k] = p1[k]
            f["check"] = f.get("pass1_check", f["check"])
            kept += 1
    p2 = res["meta"].get("pass2", {})
    p2["overturned_unconfirmed"] = p2.get("overturned_unconfirmed", 0) + kept
    p2["overturned_confirmed"] = p2.get("overturned", 0) - p2["overturned_unconfirmed"]
    res["meta"]["verified"] = sum(f["check"]["verified"] for f in res["findings"])
    return kept


if __name__ == "__main__":
    import verify, os
    for path in sys.argv[1:]:
        res = json.load(open(path))
        case = res["meta"]["cases"]
        data = os.path.join(os.path.dirname(path), "..", "..")
        corpora = [json.load(open(os.path.join(data, c, "corpus.json"))) for c in case]
        merged = {"documents": [d for c in corpora for d in c["documents"]], "contracts": [k for c in corpora for k in c["contracts"]]}
        for f in res["findings"]:
            if "pass1" in f and "pass1_check" not in f:
                f["pass1_check"] = verify.check({**f, **f["pass1"]}, merged)
        n = apply(res)
        json.dump(res, open(path, "w"), indent=1)
        print(path, "reverted", n, res["meta"]["pass2"])
