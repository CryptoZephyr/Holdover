"""Holdover from the command line, same code as the web backend.

  python3 pipeline/cli.py 0xADDRESS [0xADDRESS ...] --audits report.pdf https://... [--chain 1] [--effort low|high] [--out result.json]

The SubQ key is read from SUBQ_API_KEY."""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guards, holdover

ORDER = {"STILL LIVE": 0, "CHANGED": 1, "NOT IN DEPLOYED CODE": 2, "FIXED": 3}


def main(argv=None):
    ap = argparse.ArgumentParser(prog="holdover", description="Check every audit finding against the code deployed onchain.")
    ap.add_argument("addresses", nargs="+", help="deployed contract addresses, verified on Sourcify")
    ap.add_argument("--audits", nargs="+", required=True, help="audit PDFs, HTML or text files, or https links")
    ap.add_argument("--chain", default="1", help="chain id (default 1, Ethereum)")
    ap.add_argument("--effort", default="low", choices=["low", "high"], help="Savant reasoning effort for pass 1")
    ap.add_argument("--out", default="holdover-result.json")
    a = ap.parse_args(argv)
    key = os.environ.get("SUBQ_API_KEY", "")
    if not key:
        sys.exit("Set SUBQ_API_KEY first.")
    docs = []
    for x in a.audits:
        if x.startswith("https://") or x.startswith("http://"):
            docs.append({"name": x, "url": x})
        else:
            docs.append({"name": os.path.basename(x), "data": open(x, "rb").read()})
    emit = lambda stage, msg, **k: print(f"[{stage}] {msg}", file=sys.stderr, flush=True)
    try:
        res = holdover.run(a.chain, a.addresses, docs, key=key, effort=a.effort, emit=emit)
    except holdover.InputError as e:
        sys.exit(f"error: {e}")
    except Exception as e:
        sys.exit("error: " + guards.scrub(f"{type(e).__name__}: {e}", key))
    json.dump(res, open(a.out, "w"), indent=1)
    for f in sorted(res["findings"], key=lambda f: ORDER.get(f["verdict"], 4)):
        c = f["check"]
        where = f"{c.get('resolved_file') or f.get('file')}:{c['lines'][0]}" if c.get("lines") else f.get("file", "")
        print(f"{f['verdict']:<21} {'verified' if c['verified'] else 'UNVERIFIED':<10} {f['audit']} {f['finding_id']}  {f['title'][:60]}  {where}")
    m = res["meta"]
    print(f"\n{m['findings']} findings, {m['verified']} with verified quotes. Saved to {a.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
