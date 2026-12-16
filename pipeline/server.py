"""Holdover web backend. One endpoint, POST /api/run, streams progress as
server-sent events and ends with the result. Standard library only.

The SubQ key arrives in the request body, is used for this one run and is never
stored, logged or echoed: every message that leaves this process goes through
guards.scrub with the key."""
import base64, binascii, json, os, sys, threading, time, traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guards, holdover

MAX_BODY = 64 * 1024 * 1024
MAX_RUNS = int(os.environ.get("HOLDOVER_MAX_RUNS", "2"))
ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
EFFORTS = ("low", "high")
slots = threading.BoundedSemaphore(MAX_RUNS)


def log(msg):
    print(time.strftime("%H:%M:%S"), msg, file=sys.stderr, flush=True)


class Handler(BaseHTTPRequestHandler):
    server_version = "holdover"
    sys_version = ""

    def log_message(self, fmt, *args):  # method, path and status only, never bodies or headers
        log(f"{self.command} {self.path.split('?')[0]} {args[1] if len(args) > 1 else ''}")

    def cors(self):
        origin = self.headers.get("Origin", "")
        if "*" in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", "*")
        elif origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        if self.path.split("?")[0] in ("/", "/health"):
            return self.reply(200, {"ok": True, "service": "holdover", "busy_slots": MAX_RUNS - slots._value})
        self.reply(404, {"error": "Not found."})

    def read_request(self):
        n = self.headers.get("Content-Length", "")
        if not n.isdigit():
            raise holdover.InputError("Missing Content-Length.")
        if int(n) > MAX_BODY:
            raise holdover.InputError(f"The upload is over {MAX_BODY // (1024 * 1024)} MB.")
        try:
            req = json.loads(self.rfile.read(int(n)))
        except ValueError:
            raise holdover.InputError("The request body is not JSON.")
        if not isinstance(req, dict):
            raise holdover.InputError("The request body must be a JSON object.")
        key = str(req.get("key") or "").strip()
        if not key:
            raise holdover.InputError("Paste your SubQ API key to run Holdover.")
        effort = req.get("effort") or "low"
        if effort not in EFFORTS:
            raise holdover.InputError("Effort must be low or high.")
        docs = []
        for link in req.get("links") or []:
            if str(link).strip():
                docs.append({"name": str(link).strip()[:120], "url": str(link).strip()})
        for f in req.get("files") or []:
            try:
                data = base64.b64decode(f.get("data") or "", validate=True)
            except (binascii.Error, AttributeError):
                raise holdover.InputError("An uploaded file could not be decoded.")
            docs.append({"name": str(f.get("name") or "upload.pdf")[:120], "data": data})
        return key, effort, req.get("chain", 1), req.get("addresses") or [], docs

    def do_POST(self):
        if self.path.split("?")[0] != "/api/run":
            return self.reply(404, {"error": "Not found."})
        key = None
        try:
            key, effort, chain, addresses, docs = self.read_request()
            holdover.validate(chain, addresses, len(docs))
        except holdover.InputError as e:
            return self.reply(400, {"error": guards.scrub(e, key)})
        if not slots.acquire(blocking=False):
            return self.reply(429, {"error": "Holdover is already running the maximum number of checks. Try again in a few minutes."})
        try:
            self.stream(key, effort, chain, addresses, docs)
        finally:
            slots.release()
            key = None

    def stream(self, key, effort, chain, addresses, docs):
        self.send_response(200)
        self.cors()
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        lock = threading.Lock()
        t0 = time.time()
        state = {"stage": "code", "open": True}

        def send(event, obj):
            data = guards.scrub(json.dumps(obj), key)
            with lock:
                if not state["open"]:
                    return
                try:
                    self.wfile.write(f"event: {event}\ndata: {data}\n\n".encode())
                    self.wfile.flush()
                except OSError:
                    state["open"] = False

        def emit(stage, message, **extra):
            state["stage"] = stage
            send("progress", {"stage": stage, "message": message, "t": round(time.time() - t0), **extra})

        def heartbeat():  # Savant can think for minutes before streaming; keep the page and proxies alive
            while state["open"] and not state.get("done"):
                time.sleep(5)
                send("tick", {"stage": state["stage"], "t": round(time.time() - t0)})

        threading.Thread(target=heartbeat, daemon=True).start()
        try:
            res = holdover.run(chain, addresses, docs, key=key, effort=effort, emit=emit)
            send("result", res)
            log(f"run ok: {res['meta']['findings']} findings, {round(time.time() - t0)}s")
        except holdover.InputError as e:
            send("error", {"message": guards.scrub(e, key)})
        except Exception as e:
            msg = guards.scrub(f"{type(e).__name__}: {e}", key)
            if "HTTP 401" in msg or "HTTP 403" in msg:
                msg = "SubQ rejected the API key. Check it and try again."
            send("error", {"message": msg})
            log("run failed: " + guards.scrub("".join(traceback.format_exception_only(type(e), e)).strip(), key))
        finally:
            state["done"] = True


def main():
    port = int(os.environ.get("PORT", "8000"))
    srv = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    srv.daemon_threads = True
    log(f"holdover backend on :{port}, origins {ORIGINS}, max runs {MAX_RUNS}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
