"""Stream one request to SubQ Savant and save everything we get back.
The key is passed in, or read from SUBQ_API_KEY. It is only ever put in the
Authorization header, never written to the log."""
import json, os, sys, time, urllib.error, urllib.request

URL = os.environ.get("SUBQ_BASE_URL", "https://api.subq.ai/v1") + "/chat/completions"
MODEL = os.environ.get("SUBQ_MODEL", "subq-savant-1.4")


def run(prompt, log_path, effort="high", progress=None, key=None, on_first=None):
    body = {"model": MODEL, "stream": True, "stream_options": {"include_usage": True},
            "reasoning_effort": effort, "messages": [{"role": "user", "content": prompt}]}
    key = key or os.environ.get("SUBQ_API_KEY", "")
    if not key:
        raise RuntimeError("No SubQ API key was given")
    req = urllib.request.Request(URL, json.dumps(body).encode(),
                                 {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    t0 = time.time(); text = []; usage = None; first = None; events = 0; timeline = []
    try:
        resp = urllib.request.urlopen(req, timeout=1800)
    except urllib.error.HTTPError as e:
        detail = e.read(2000).decode("utf-8", "replace")
        raise RuntimeError(f"SubQ returned HTTP {e.code}: {detail}") from None
    log = open(log_path, "w") if log_path else open(os.devnull, "w")
    with resp, log:
        for raw in resp:
            line = raw.decode().strip()
            if not line.startswith("data:") or line == "data: [DONE]":
                continue
            log.write(line + "\n"); events += 1
            j = json.loads(line[5:])
            if j.get("error"):
                raise RuntimeError(j["error"])
            if j.get("usage"):
                usage = j["usage"]
            for ch in j.get("choices", []):
                piece = ch.get("delta", {}).get("content")
                if piece:
                    if first is None:
                        first = time.time() - t0
                        if on_first:
                            on_first(first)
                    text.append(piece)
            if events % 100 == 0:
                timeline.append([round(time.time() - t0, 1), events, sum(map(len, text))])
            if progress and events % 200 == 0:
                progress(time.time() - t0, events)
    return {"content": "".join(text), "usage": usage, "latency_s": round(time.time() - t0, 1),
            "first_content_s": round(first, 1) if first else None, "model": MODEL, "effort": effort,
            "events": events, "timeline": timeline}


def parse_json(content):
    s = content.strip()
    if s.startswith("```"):
        s = s.split("\n", 1)[1].rsplit("```", 1)[0]
    return json.loads(s[s.find("{"): s.rfind("}") + 1])
