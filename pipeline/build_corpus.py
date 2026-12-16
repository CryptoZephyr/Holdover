"""Build data/<case>/corpus.json: cleaned audit text plus deployed source."""
import json, os, sys
import documents, sourcify

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")


def build(case_id):
    case = json.load(open(os.path.join(HERE, "cases.json")))[case_id]
    out = {"case": case_id, "name": case["name"], "role": case["role"], "documents": [], "contracts": []}
    for d in case["documents"]:
        text = documents.get(d["url"])
        out["documents"].append({**d, "text": text})
        print(f"  doc {d['id']}: {len(text):,} chars", file=sys.stderr)
    for c in case["contracts"]:
        src = sourcify.get(c["chain"], c["address"])
        out["contracts"].append(src)
        n = sum(len(v) for v in src["files"].values())
        print(f"  contract {src['contract']} {c['address']}: {len(src['files'])}/{src['bundle_files']} files, {n:,} chars", file=sys.stderr)
    os.makedirs(os.path.join(DATA, case_id), exist_ok=True)
    json.dump(out, open(os.path.join(DATA, case_id, "corpus.json"), "w"))


if __name__ == "__main__":
    for cid in sys.argv[1:]:
        print(cid, file=sys.stderr); build(cid)
