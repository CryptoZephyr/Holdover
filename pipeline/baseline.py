"""Retrieval baseline: for each ground-truth finding, BM25-retrieve the top-k
chunks of deployed source and ask Savant for a verdict from those chunks only.
Same model, same finding text; the only difference is what it gets to read."""
import json, math, os, re, sys
import prompt, savant, verify

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
CHUNK, K = 40, 8
TOK = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")


def chunks(corpus):
    out = []
    for c in corpus["contracts"]:
        for path, src in c["files"].items():
            lines = src.splitlines()
            for i in range(0, len(lines), CHUNK):
                out.append({"address": c["address"], "file": path, "start": i + 1,
                            "text": "\n".join(lines[i:i + CHUNK])})
    return out


def bm25(query, docs, k1=1.5, b=0.75):
    toks = [[t.lower() for t in TOK.findall(d["text"])] for d in docs]
    avg = sum(map(len, toks)) / len(toks)
    df = {}
    for t in toks:
        for w in set(t):
            df[w] = df.get(w, 0) + 1
    q = [w.lower() for w in TOK.findall(query)]
    scores = []
    for t in toks:
        tf = {}
        for w in t:
            tf[w] = tf.get(w, 0) + 1
        s = 0
        for w in q:
            if w in tf:
                idf = math.log(1 + (len(toks) - df[w] + .5) / (df[w] + .5))
                s += idf * tf[w] * (k1 + 1) / (tf[w] + k1 * (1 - b + b * len(t) / avg))
        scores.append(s)
    return sorted(range(len(docs)), key=lambda i: -scores[i])[:K]


def main(case_id, out_name=None):
    corpus = json.load(open(os.path.join(DATA, case_id, "corpus.json")))
    gts = [g for g in json.load(open(os.path.join(HERE, "ground_truth.json"))) if g["case"] == case_id]
    ch = chunks(corpus)
    out_dir = os.path.join(DATA, "runs", out_name or f"baseline-{case_id}"); os.makedirs(out_dir, exist_ok=True)
    findings = []
    for n, g in enumerate(gts):
        top = [ch[i] for i in bm25(g["query"], ch)]
        ctx = "".join(f"\n----- FILE {c['file']} (address {c['address']}) lines {c['start']}+ -----\n{c['text']}" for c in top)
        p = (f"Audit finding ({g['audit']} {g['finding_id']}):\n{g['query']}\n\nRetrieved deployed source chunks:{ctx}\n\n"
             "Decide from the deployed code above whether this finding is FIXED, STILL LIVE, CHANGED (partial fix: the flagged weakness survives) "
             "or NOT IN DEPLOYED CODE. Output ONLY JSON: {\"verdict\":\"...\",\"address\":\"0x...\",\"file\":\"...\",\"code_quote\":\"exact lines\",\"reason\":\"...\"}")
        r = savant.run(p, os.path.join(out_dir, f"stream-{n}.jsonl"))
        f = savant.parse_json(r["content"])
        f.update(finding_id=g["finding_id"], title=g["finding_id"], audit=g["audit"], audit_quote=g["query"],
                 usage=r["usage"], latency_s=r["latency_s"], retrieved=[f"{c['file']}:{c['start']}" for c in top])
        f["check"] = verify.check(f, corpus)
        findings.append(f)
        print(g["finding_id"], f["verdict"], file=sys.stderr)
    json.dump({"meta": {"cases": [case_id], "method": f"BM25 top-{K} x {CHUNK}-line chunks"}, "findings": findings},
              open(os.path.join(out_dir, "result.json"), "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
