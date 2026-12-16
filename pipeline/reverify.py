"""Re-run the quote check on saved results (no model calls)."""
import json, os, sys
import verify

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
for name in sys.argv[1:]:
    p = os.path.join(DATA, "runs", name, "result.json")
    res = json.load(open(p))
    corp = [json.load(open(os.path.join(DATA, c, "corpus.json"))) for c in res["meta"]["cases"]]
    merged = {"documents": [d for c in corp for d in c["documents"]], "contracts": [k for c in corp for k in c["contracts"]]}
    before = sum(f["check"]["verified"] for f in res["findings"])
    for f in res["findings"]:
        f["check"] = verify.check(f, merged)
    res["meta"]["verified"] = sum(f["check"]["verified"] for f in res["findings"])
    json.dump(res, open(p, "w"), indent=1)
    print(name, before, "->", res["meta"]["verified"], "of", len(res["findings"]))
