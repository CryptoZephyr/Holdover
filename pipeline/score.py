"""Score a run (or the baseline) against the hand-checked ground truth."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))


def find(gt, findings):
    """Exact audit + finding id first; keyword match within the same audit as fallback."""
    addrs = {a.lower() for a in gt.get("addresses", [gt["address"]])}
    same = [f for f in findings if f.get("address", "").lower() in addrs and f.get("audit") == gt["audit"]]
    fid = gt["finding_id"].lower()
    for f in same:
        if str(f.get("finding_id", "")).lower().strip() == fid:
            return f
    keys = [k.lower() for k in gt["match"]]
    for f in same:
        blob = " ".join(str(f.get(k, "")) for k in ("finding_id", "title")).lower()
        if any(k in blob for k in keys):
            return f
    for f in same:
        blob = " ".join(str(f.get(k, "")) for k in ("audit_quote", "reason")).lower()
        if any(k in blob for k in keys):
            return f
    return None


def score(findings, cases, subset=None):
    gts = [g for g in json.load(open(os.path.join(HERE, "ground_truth.json")))
           if g["case"] in cases and (subset is None or g.get("set") == subset)]
    rows = []
    for g in gts:
        f = find(g, findings)
        rows.append({"case": g["case"], "set": g.get("set"), "finding": g["finding_id"], "expected": g["expected"],
                     "got": f["verdict"] if f else "MISSED",
                     "correct": bool(f) and f["verdict"] == g["expected"],
                     "verified": bool(f) and f.get("check", {}).get("verified", False)})
    return {"correct": sum(r["correct"] for r in rows), "total": len(rows), "rows": rows}


if __name__ == "__main__":
    r = json.load(open(sys.argv[1]))
    print(json.dumps(score(r["findings"], r["meta"]["cases"]), indent=1))
