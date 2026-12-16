"""Mechanically check every quote the model returns.
audit_quote must appear in the cited audit text, code_quote must appear in the
cited deployed file; we record the real line numbers of the code quote."""
import re


def norm(s):
    s = s.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    s = s.replace("\u2013", "-").replace("\u2014", "-").replace("\ufb01", "fi").replace("\ufb02", "fl")
    return re.sub(r"\s+", " ", s).strip().lower()


def strip_numbers(q):
    return "\n".join(re.sub(r"^\s*\d+\|\s?", "", ln) for ln in q.splitlines())


def find_lines(src, quote):
    """Return (start, end) 1-based lines where the normalised quote occurs, else None."""
    lines = src.splitlines()
    qn = norm(quote)
    first = norm(quote.strip().splitlines()[0]) if quote.strip() else ""
    for i, ln in enumerate(lines):
        if first and first[:40] in norm(ln) or (not first):
            acc = ""
            for j in range(i, min(i + 60, len(lines))):
                acc = norm(acc + " " + lines[j])
                if qn in acc:
                    return i + 1, j + 1
                if len(acc) > len(qn) + 400:
                    break
    return None


def check(finding, corpus):
    docs = {d["id"]: d["text"] for d in corpus["documents"]}
    res = {"audit_quote_ok": False, "code_quote_ok": False, "lines": None, "address_ok": False}
    aq = finding.get("audit_quote") or ""
    text = docs.get(finding.get("audit"))
    hay = [text] if text else list(docs.values())
    res["audit_quote_ok"] = bool(aq) and any(norm(aq) in norm(t) for t in hay)
    if aq and not res["audit_quote_ok"]:
        # Some PDFs (e.g. ABDK reports) extract letter-spaced ("C V F - 4 8"); accept an exact
        # match once all whitespace is removed, and label it so the UI can say so.
        squash = lambda x: re.sub(r"\s+", "", norm(x))
        if len(squash(aq)) >= 25 and any(squash(aq) in squash(t) for t in hay):
            res["audit_quote_ok"] = True
            res["audit_match"] = "ignoring spacing"
    cq = strip_numbers(finding.get("code_quote") or "")
    addr = (finding.get("address") or "").lower()
    for c in corpus["contracts"]:
        if c["address"].lower() != addr:
            continue
        res["address_ok"] = True
        files = c["files"]
        f = finding.get("file") or ""
        cands = [f] if f in files else [k for k in files if k.endswith(f.split("/")[-1])] or list(files)
        for k in cands:
            hit = cq and find_lines(files[k], cq)
            if hit:
                res.update(code_quote_ok=True, lines=list(hit), resolved_file=k)
                break
    res["verified"] = res["audit_quote_ok"] and res["code_quote_ok"] and res["address_ok"]
    return res
