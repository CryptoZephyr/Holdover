import base64, contextlib, io, json, os, socket, sys, threading, unittest, urllib.request
from http.server import ThreadingHTTPServer
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import guards, holdover, savant, server, sourcify

KEY = "subq-test-1234567890abcdefSECRET"
SRC = "contract Vault {\n    function swap() external {\n        require(balanceAfter >= balanceBefore);\n        _send();\n    }\n}\n"
AUDIT = ("Finding V-1 Swap balance check. The balance check in swap() can be tricked by a reentrant callback. "
         "Status: Code Corrected. " * 4)
PASS1 = {"findings": [{"audit": "vault-audit", "finding_id": "V-1", "title": "Swap balance check", "severity": "High",
                       "audit_status": "Code Corrected", "verdict": "FIXED", "address": "0x" + "ab" * 20, "file": "src/Vault.sol",
                       "code_quote": "require(balanceAfter >= balanceBefore);", "audit_quote": "The balance check in swap() can be tricked by a reentrant callback.",
                       "reason": "Guard added."}]}
PASS2 = {"findings": [{**PASS1["findings"][0], "verdict": "CHANGED", "mechanisms": [], "reason": "Check is unchanged."}]}


def fake_sourcify(chain, addr):
    return {"compilation": {"fullyQualifiedName": "src/Vault.sol:Vault", "name": "Vault", "compilerVersion": "0.8.24", "compilerSettings": {}},
            "sources": {"src/Vault.sol": {"content": SRC}}}


def public(host, port, proto=0):
    return [(2, 1, 6, "", ("93.184.216.34", 443))]


class Scrub(unittest.TestCase):
    def test_removes_given_key(self):
        self.assertNotIn(KEY, guards.scrub(f"failed with {KEY} in it", KEY))

    def test_removes_bearer_and_key_shapes_without_being_told(self):
        s = guards.scrub("Authorization: Bearer abcdefghijklmnop12345 and sk-ABCDEFGHIJKLMNOPQRST")
        self.assertNotIn("abcdefghijklmnop12345", s); self.assertNotIn("sk-ABCDEFGHIJKLMNOPQRST", s)


class FetchGuards(unittest.TestCase):
    def resolver(self, ip):
        return lambda host, port, proto=0: [(2, 1, 6, "", (ip, 443))]

    def test_http_rejected(self):
        with self.assertRaises(guards.FetchError): guards.check_url("http://example.com/a.pdf", public)

    def test_other_schemes_rejected(self):
        for u in ("file:///etc/passwd", "ftp://example.com/a", "gopher://x"):
            with self.assertRaises(guards.FetchError): guards.check_url(u, public)

    def test_private_and_internal_addresses_rejected(self):
        for ip in ("127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "fd00::1", "0.0.0.0", "::ffff:127.0.0.1", "100.64.0.1"):
            with self.assertRaises(guards.FetchError, msg=ip): guards.check_url("https://x.test/a.pdf", self.resolver(ip))

    def test_odd_port_and_credentials_rejected(self):
        for u in ("https://example.com:8443/a", "https://user:pw@example.com/a"):
            with self.assertRaises(guards.FetchError): guards.check_url(u, public)

    def test_public_https_allowed(self):
        self.assertEqual(guards.check_url("https://example.com/a.pdf", public), "https://example.com/a.pdf")

    def test_redirect_to_private_rejected(self):
        h = guards._Redirects(); req = urllib.request.Request("https://example.com/a")
        with self.assertRaises(guards.FetchError):
            h.redirect_request(req, None, 302, "Found", {}, "http://169.254.169.254/latest")

    def test_size_cap(self):
        class R(io.BytesIO): headers = {}
        with self.assertRaises(guards.FetchError): guards.read_capped(R(b"x" * 101), cap=100)
        self.assertEqual(len(guards.read_capped(R(b"x" * 100), cap=100)), 100)


class Inputs(unittest.TestCase):
    def test_bad_inputs_get_clear_errors(self):
        for args in [(1, [], 1), (1, ["0x123"], 1), (1, ["0x" + "ab" * 20], 0), ("eth", ["0x" + "ab" * 20], 1), (1, ["0x" + "ab" * 20] * 7, 1)]:
            with self.assertRaises(holdover.InputError): holdover.validate(*args)

    def test_fake_pdf_rejected(self):
        with self.assertRaises(holdover.InputError): holdover.doc_text(b"not a pdf at all" * 50, "report.pdf")

    def test_unverified_contract_message(self):
        import urllib.error
        def missing(chain, addr): raise urllib.error.HTTPError("u", 404, "nf", {}, None)
        old = sourcify.fetch; sourcify.fetch = missing
        try:
            with self.assertRaisesRegex(holdover.InputError, "not verified on Sourcify"):
                holdover.build_corpus(1, ["0x" + "ab" * 20], [{"name": "a.txt", "data": AUDIT.encode()}])
        finally:
            sourcify.fetch = old


class EndToEnd(unittest.TestCase):
    """Full web run against a mocked Sourcify and Savant: SSE progress, result, gate, and no key anywhere in the logs."""

    def setUp(self):
        self.old = (sourcify.fetch, savant.run)
        self.calls = []
        def fake_run(prompt, log_path, effort="high", progress=None, key=None, on_first=None):
            self.calls.append(key)
            if progress: progress(3.0, 200)
            if on_first: on_first(2.0)
            out = PASS1 if len(self.calls) == 1 else PASS2
            return {"content": json.dumps(out), "usage": {"prompt_tokens": 100}, "latency_s": 3.0, "first_content_s": 1.0,
                    "model": "subq-savant-1.4", "effort": effort, "events": 200, "timeline": []}
        sourcify.fetch, savant.run = fake_sourcify, fake_run
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}/api/run"

    def tearDown(self):
        sourcify.fetch, savant.run = self.old
        self.srv.shutdown(); self.srv.server_close()

    def post(self, body):
        req = urllib.request.Request(self.url, json.dumps(body).encode(), {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

    def body(self, **kw):
        b = {"key": KEY, "chain": 1, "addresses": ["0x" + "AB" * 20],
             "files": [{"name": "vault-audit.txt", "data": base64.b64encode(AUDIT.encode()).decode()}]}
        b.update(kw); return b

    def test_run_streams_progress_and_gated_result(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            status, text = self.post(self.body())
        self.assertEqual(status, 200)
        events = [blk.split("\n", 1) for blk in text.strip().split("\n\n")]
        names = [e[0].replace("event: ", "") for e in events]
        stages = {json.loads(e[1][6:]).get("stage") for e in events if e[0] == "event: progress"}
        self.assertEqual(stages, {"code", "docs", "savant", "holdover", "quotes"})
        res = json.loads(events[names.index("result")][1][6:])
        f = res["findings"][0]
        self.assertEqual(f["verdict"], "CHANGED"); self.assertTrue(f["check"]["verified"])
        self.assertEqual(f["check"]["lines"], [3, 3]); self.assertEqual(f["pass1"]["verdict"], "FIXED")
        self.assertEqual(self.calls, [KEY, KEY])
        self.assertNotIn(KEY, text); self.assertNotIn(KEY, err.getvalue())

    def test_gate_blocks_unverified_overturn(self):
        PASS2["findings"][0]["code_quote"] = "require(made_up);"
        try:
            with contextlib.redirect_stderr(io.StringIO()):
                _, text = self.post(self.body())
        finally:
            PASS2["findings"][0]["code_quote"] = PASS1["findings"][0]["code_quote"]
        res = json.loads(text.split("event: result\ndata: ")[1].split("\n\n")[0])
        self.assertEqual(res["findings"][0]["verdict"], "FIXED"); self.assertIn("challenge_unconfirmed", res["findings"][0])

    def test_key_in_upstream_error_is_scrubbed(self):
        def boom(*a, **k): raise RuntimeError(f"upstream echoed Authorization: Bearer {KEY}")
        savant.run = boom
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            _, text = self.post(self.body())
        self.assertIn("event: error", text)
        self.assertNotIn(KEY, text); self.assertNotIn(KEY, err.getvalue())

    def test_bad_request_is_400_without_key(self):
        with contextlib.redirect_stderr(io.StringIO()):
            status, text = self.post(self.body(addresses=["0xnope"]))
        self.assertEqual(status, 400); self.assertIn("not a contract address", text); self.assertNotIn(KEY, text)
        with contextlib.redirect_stderr(io.StringIO()):
            status, text = self.post(self.body(key=""))
        self.assertEqual(status, 400)

    def test_link_to_internal_address_refused(self):
        with contextlib.redirect_stderr(io.StringIO()):
            _, text = self.post(self.body(files=[], links=["https://127.0.0.1/a.pdf"]))
        self.assertIn("private or internal", text)


if __name__ == "__main__":
    unittest.main()
