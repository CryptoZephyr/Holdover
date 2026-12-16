"""Run Holdover on one or more cases in ONE Savant request and save results."""
import json, os, sys, time
import prompt, savant, verify

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")


def main(case_ids, out_name, effort):
    corpora = [json.load(open(os.path.join(DATA, c, "corpus.json"))) for c in case_ids]
    merged = {"documents": [d for c in corpora for d in c["documents"]],
              "contracts": [k for c in corpora for k in c["contracts"]]}
    p = prompt.build(merged)
    out_dir = os.path.join(DATA, "runs", out_name); os.makedirs(out_dir, exist_ok=True)
    print(f"prompt chars {len(p):,}", file=sys.stderr)
    r = savant.run(p, os.path.join(out_dir, "stream.jsonl"), effort,
                   progress=lambda t, n: print(f"  {t:.0f}s, {n} events", file=sys.stderr))
    open(os.path.join(out_dir, "content.txt"), "w").write(r["content"])
    findings = savant.parse_json(r["content"])["findings"]
    for f in findings:
        f["check"] = verify.check(f, merged)
    v = sum(f["check"]["verified"] for f in findings)
    meta = {k: r[k] for k in ("usage", "latency_s", "first_content_s", "model", "effort", "events", "timeline")}
    meta.update(cases=case_ids, prompt_chars=len(p), findings=len(findings), verified=v,
                run_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))
    json.dump({"meta": meta, "findings": findings}, open(os.path.join(out_dir, "result.json"), "w"), indent=1)
    print(json.dumps(meta, indent=1))


if __name__ == "__main__":
    args = sys.argv[1:]
    effort = "high"
    if args and args[0].startswith("--effort="):
        effort = args.pop(0).split("=", 1)[1]
    main(args[:-1], args[-1], effort)
