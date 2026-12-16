"""Download audit reports (PDF or HTML) and turn them into clean text."""
import html, re, subprocess, tempfile, urllib.request

UA = {"User-Agent": "holdover/0.1"}


def fetch_bytes(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read(), r.headers.get("Content-Type", "")


def pdf_text(data):
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data); f.flush()
        out = subprocess.run(["pdftotext", "-layout", f.name, "-"], capture_output=True, check=True, timeout=90)
    return out.stdout.decode("utf-8", "replace")


def html_text(data):
    t = data.decode("utf-8", "replace")
    t = re.sub(r"(?is)<(script|style|nav|footer|header)[^>]*>.*?</\1>", " ", t)
    t = re.sub(r"(?i)<br\s*/?>|</(p|div|h\d|li|tr|pre)>", "\n", t)
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    return t


def clean(text):
    lines = []
    for ln in text.replace("\f", "\n").splitlines():
        s = ln.strip()
        # pdftotext leaks the diagonal DRAFT watermark as lines holding 1-2 capital letters
        if re.fullmatch(r"[A-Z]{1,2}", s):
            continue
        lines.append(re.sub(r"[ \t]+", " ", s))
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def get(url):
    data, ctype = fetch_bytes(url)
    raw = pdf_text(data) if data[:4] == b"%PDF" else html_text(data)
    return clean(raw)
