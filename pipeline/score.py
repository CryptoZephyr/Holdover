"""Score a run (or the baseline) against the hand-checked ground truth."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))


def find(gt, findings):
    keys = [k.lower() for k in gt["match"]]
    for f in findings:
        blob = " ".join(str(f.get(k, "")) for k in ("finding_id", "title", "audit_quote", "reason")).lower()
        if f.get("address", "").lower() == gt["address"].lower() and any(k in blob for k in keys):
            return f
    return None


def score(findings, cases):
    gts = [g for g in json.load(open(os.path.join(HERE, "ground_truth.json"))) if g["case"] in cases]
    rows = []
    for g in gts:
        f = find(g, findings)
        rows.append({"finding": g["finding_id"], "expected": g["expected"],
                     "got": f["verdict"] if f else "MISSED",
                     "correct": bool(f) and f["verdict"] == g["expected"],
                     "verified": bool(f) and f.get("check", {}).get("verified", False)})
    return {"correct": sum(r["correct"] for r in rows), "total": len(rows), "rows": rows}


if __name__ == "__main__":
    r = json.load(open(sys.argv[1]))
    print(json.dumps(score(r["findings"], r["meta"]["cases"]), indent=1))
