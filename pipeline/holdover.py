"""One Holdover run on user input: fetch deployed code and audits, pass 1,
holdover pass, quote gate. The verdict prompts and the gate are the frozen
method (prompt.py, challenge.py, gate.py); this file only wires them up for
input that is not in cases.json. Used by the web backend and the CLI."""
import json, os, re, time, urllib.error, urllib.parse
import challenge, documents, guards, prompt, savant, sourcify, verify

MAX_ADDRESSES = 6
MAX_DOCS = 12
MAX_DOC_BYTES = 20 * 1024 * 1024
MAX_PROMPT_CHARS = 6_000_000  # comfortably under Savant's 4M-token window
ADDR = re.compile(r"^0x[0-9a-fA-F]{40}$")


class InputError(ValueError):
    """A problem with what the user gave us, safe to show them as is."""


def doc_id(name, used):
    base = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(os.path.basename(name or "audit"))[0].lower()).strip("-")[:40] or "audit"
    i, out = 2, base
    while out in used:
        out, i = f"{base}-{i}", i + 1
    used.add(out)
    return out


def doc_text(data, name):
    if not data:
        raise InputError(f"{name} is empty.")
    if data[:4] == b"%PDF":
        try:
            text = documents.pdf_text(data)
        except Exception:
            raise InputError(f"{name} could not be read as a PDF.")
    elif name.lower().endswith((".pdf",)):
        raise InputError(f"{name} is named .pdf but is not a PDF file.")
    else:
        if b"\x00" in data[:4096]:
            raise InputError(f"{name} is not a PDF, HTML or text file.")
        text = documents.html_text(data) if b"<" in data[:2048] else data.decode("utf-8", "replace")
    text = documents.clean(text)
    if len(text) < 200:
        raise InputError(f"{name} has almost no readable text (a scanned PDF needs OCR first).")
    return text


def validate(chain, addresses, n_docs):
    try:
        chain = int(chain)
    except (TypeError, ValueError):
        raise InputError("Chain must be a number, for example 1 for Ethereum.")
    if not 0 < chain < 10**10:
        raise InputError("Chain id is out of range.")
    addrs = [a.strip() for a in addresses if a and a.strip()]
    if not addrs:
        raise InputError("Give at least one contract address.")
    if len(addrs) > MAX_ADDRESSES:
        raise InputError(f"At most {MAX_ADDRESSES} contract addresses per run.")
    for a in addrs:
        if not ADDR.match(a):
            raise InputError(f"{a[:60]} is not a contract address (0x followed by 40 hex characters).")
    if not n_docs:
        raise InputError("Add at least one audit report, as a PDF upload or an https link.")
    if n_docs > MAX_DOCS:
        raise InputError(f"At most {MAX_DOCS} audit documents per run.")
    return chain, list(dict.fromkeys(a.lower() for a in addrs))


def build_corpus(chain, addresses, docs, emit=lambda *a, **k: None):
    """docs: list of {"name", "url"} or {"name", "data": bytes}."""
    chain, addrs = validate(chain, addresses, len(docs))
    corpus = {"documents": [], "contracts": []}
    for a in addrs:
        emit("code", f"Fetching verified source for {a} on chain {chain}")
        try:
            src = sourcify.get(chain, a)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise InputError(f"{a} is not verified on Sourcify for chain {chain}. Holdover needs verified source.")
            raise InputError(f"Sourcify returned HTTP {e.code} for {a}.")
        except (urllib.error.URLError, TimeoutError, KeyError):
            raise InputError(f"Could not fetch verified source for {a} from Sourcify.")
        corpus["contracts"].append(src)
        emit("code", f"{src['contract']}: {len(src['files'])} source files")
    used = set()
    for d in docs:
        name = (d.get("name") or d.get("url") or "audit")[:120]
        if d.get("url") and name == d["url"][:120]:
            name = urllib.parse.unquote(urllib.parse.urlsplit(d["url"]).path.rsplit("/", 1)[-1]) or name
        emit("docs", f"Reading {name}")
        if d.get("url"):
            try:
                data, _ = guards.safe_get(d["url"], MAX_DOC_BYTES)
            except guards.FetchError as e:
                raise InputError(f"{name}: {e}")
        else:
            data = d.get("data") or b""
            if len(data) > MAX_DOC_BYTES:
                raise InputError(f"{name} is larger than {MAX_DOC_BYTES // (1024 * 1024)} MB.")
        text = doc_text(data, name)
        corpus["documents"].append({"id": doc_id(name, used), "title": name, "url": d.get("url", ""), "text": text})
        emit("docs", f"{name}: {len(text):,} characters of text")
    size = len(prompt.build(corpus))
    if size > MAX_PROMPT_CHARS:
        raise InputError(f"Code plus audits come to {size:,} characters, over the {MAX_PROMPT_CHARS:,} limit. Drop a document or a contract.")
    return corpus


def analyze(corpus, key=None, effort="low", emit=lambda *a, **k: None, log_dir=None):
    p = prompt.build(corpus)
    emit("savant", f"Pass 1: Savant reads {len(p):,} characters in one request", chars=len(p))
    tick = lambda t, n: emit("savant", f"Savant is reading and reasoning ({n:,} stream events so far)", elapsed=round(t), events=n)
    first = lambda t: emit("savant", f"Savant finished reasoning after {t:.0f}s and is writing its rulings")
    r = savant.run(p, os.path.join(log_dir, "stream.jsonl") if log_dir else None, effort, progress=tick, key=key, on_first=first)
    try:
        findings = savant.parse_json(r["content"])["findings"]
    except (ValueError, KeyError):
        raise RuntimeError("Savant's answer was not the expected JSON. Try the run again.")
    emit("savant", f"Savant returned {len(findings)} rulings in {r['latency_s']:.0f}s")
    emit("quotes", f"Checking {len(findings)} findings' quotes against the audits and deployed code")
    for f in findings:
        f["check"] = verify.check(f, corpus)
    meta = {k: r[k] for k in ("usage", "latency_s", "first_content_s", "model", "effort", "events", "timeline")}
    meta.update(prompt_chars=len(p), findings=len(findings), verified=sum(f["check"]["verified"] for f in findings),
                run_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                contracts=[{"address": c["address"], "chain": c["chain"], "contract": c["contract"]} for c in corpus["contracts"]],
                documents=[{"id": d["id"], "title": d["title"], "url": d["url"]} for d in corpus["documents"]])
    res = {"meta": meta, "findings": findings}
    n_fixed = sum(f["verdict"] == "FIXED" for f in findings)
    emit("holdover", f"Holdover pass: re-checking {n_fixed} FIXED verdict{"" if n_fixed == 1 else "s"} against each weak mechanism the auditor named" if n_fixed else "Holdover pass: no FIXED verdicts to re-check, skipped")
    tick2 = lambda t, n: emit("holdover", f"Holdover pass is reasoning ({n:,} stream events so far)", elapsed=round(t), events=n)
    challenge.holdover_pass(res, corpus, effort="low", log_dir=log_dir, key=key, progress=tick2)
    p2 = res["meta"]["pass2"]
    emit("quotes", f"Gate: {p2.get('overturned_confirmed', 0)} overturns confirmed by verified quotes, {p2.get('overturned_unconfirmed', 0)} blocked")
    return res


def run(chain, addresses, docs, key=None, effort="low", emit=lambda *a, **k: None, log_dir=None):
    corpus = build_corpus(chain, addresses, docs, emit)
    return analyze(corpus, key, effort, emit, log_dir)
