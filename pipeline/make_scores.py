"""Write data/scores.json: pass 1, pass 1 + holdover pass, and the retrieval
baseline, scored on the tuned set and the held-out set separately."""
import json, os, sys
import score

SUFFIX = sys.argv[1] if len(sys.argv) > 1 else ""  # e.g. "-r2" for the repeat run

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
CASES = ["k3-sbold", "uniswap-v4", "morpho-blue", "permit2", "liquity-v2"]


def load(name):
    p = os.path.join(DATA, "runs", name, "result.json")
    return json.load(open(p))["findings"] if os.path.exists(p) else []


full = [f for c in CASES for f in load(c + SUFFIX)]
pass1 = [{**f, "verdict": f["pass1"]["verdict"]} if "pass1" in f else f for f in full]
base = [f for c in CASES for f in load(f"baseline-{c}{SUFFIX}")]
combined = load("combined-all") if not SUFFIX else []
out = {}
for subset in ("tuned", "heldout", "heldout-crossfile"):
    out[subset] = {"full": score.score(full, CASES, subset), "pass1": score.score(pass1, CASES, subset),
                   "baseline": score.score(base, CASES, subset)}
    if combined:
        out[subset]["combined_pass1"] = score.score(combined, CASES, subset)
# holdover-pass flips on held-out items labelled FIXED (the false-flip check)
fixed_ids = [r for r in out["heldout"]["pass1"]["rows"] if r["expected"] == "FIXED"]
flips = [r for r, q in zip(out["heldout"]["pass1"]["rows"], out["heldout"]["full"]["rows"])
         if r["expected"] == "FIXED" and r["got"] == "FIXED" and q["got"] != "FIXED"]
out["heldout"]["false_flips"] = {"fixed_labels": len(fixed_ids), "flipped": [r["finding"] for r in flips]}
json.dump(out, open(os.path.join(DATA, f"scores{SUFFIX}.json"), "w"), indent=1)
for s in ("tuned", "heldout", "heldout-crossfile"):
    print(s, {k: f"{v['correct']}/{v['total']}" for k, v in out[s].items() if isinstance(v, dict) and "correct" in v})
print("false flips", out["heldout"]["false_flips"])
