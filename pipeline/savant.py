"""Stream one request to SubQ Savant and save everything we get back.
The key is read from SUBQ_API_KEY (in this workspace a proxy injects it)."""
import json, os, sys, time, urllib.request

URL = os.environ.get("SUBQ_BASE_URL", "https://api.subq.ai/v1") + "/chat/completions"
MODEL = os.environ.get("SUBQ_MODEL", "subq-savant-1.4")


def run(prompt, log_path, effort="high", progress=None):
    body = {"model": MODEL, "stream": True, "stream_options": {"include_usage": True},
            "reasoning_effort": effort, "messages": [{"role": "user", "content": prompt}]}
    key = os.environ.get("SUBQ_API_KEY", "")
    if not key:
        sys.exit("SUBQ_API_KEY is not set")
    req = urllib.request.Request(URL, json.dumps(body).encode(),
                                 {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    t0 = time.time(); text = []; usage = None; first = None; events = 0; timeline = []
    with urllib.request.urlopen(req, timeout=1800) as resp, open(log_path, "w") as log:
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
                    first = first or time.time() - t0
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
