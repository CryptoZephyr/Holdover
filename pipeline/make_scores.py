"""Write data/scores.json: pass 1, pass 1+2 and the retrieval baseline, all
scored against the same hand-checked ground truth."""
import json, os
import score

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
CASES = ["k3-sbold", "uniswap-v4"]


def load(name):
    p = os.path.join(DATA, "runs", name, "result.json")
    return json.load(open(p))["findings"] if os.path.exists(p) else []


full = [f for c in CASES for f in load(c)]
pass1 = [{**f, "verdict": f["pass1"]["verdict"]} if "pass1" in f else f for f in full]
base = [f for c in CASES for f in load(f"baseline-{c}")]
out = {"full": score.score(full, CASES), "pass1": score.score(pass1, CASES), "baseline": score.score(base, CASES)}
json.dump(out, open(os.path.join(DATA, "scores.json"), "w"), indent=1)
print({k: f"{v['correct']}/{v['total']}" for k, v in out.items()})
