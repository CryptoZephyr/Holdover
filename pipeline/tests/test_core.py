import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import documents, gate, sourcify, verify, score

SRC = "contract A {\n    function f() external {\n        uint256 x = 1;\n        emit Done(x);\n    }\n}\n"
CORPUS = {"documents": [{"id": "aud", "text": "The balance  check in\n_execute() can be tricked."}],
          "contracts": [{"address": "0xAbC", "files": {"src/A.sol": SRC}}]}


class Verify(unittest.TestCase):
    def finding(self, **kw):
        f = {"audit": "aud", "audit_quote": "The balance check in _execute() can be tricked.", "address": "0xabc",
             "file": "src/A.sol", "code_quote": "uint256 x = 1;\n        emit Done(x);"}
        f.update(kw); return f

    def test_verbatim_quotes_pass_with_lines(self):
        r = verify.check(self.finding(), CORPUS)
        self.assertTrue(r["verified"]); self.assertEqual(r["lines"], [3, 4])

    def test_line_number_prefixes_are_ignored(self):
        r = verify.check(self.finding(code_quote="    3|         uint256 x = 1;"), CORPUS)
        self.assertTrue(r["code_quote_ok"]); self.assertEqual(r["lines"], [3, 3])

    def test_invented_code_fails(self):
        self.assertFalse(verify.check(self.finding(code_quote="require(msg.sender == owner);"), CORPUS)["verified"])

    def test_invented_audit_quote_fails(self):
        self.assertFalse(verify.check(self.finding(audit_quote="This is fine."), CORPUS)["audit_quote_ok"])

    def test_wrong_address_fails(self):
        self.assertFalse(verify.check(self.finding(address="0xdead"), CORPUS)["verified"])


    def test_letter_spaced_pdf_text_matches_ignoring_spacing(self):
        corpus = {"documents": [{"id": "aud", "text": "S p e c i f y i n g a p a r t i c u l a r c o m p i l e r v e r s i o n"}],
                  "contracts": CORPUS["contracts"]}
        r = verify.check(self.finding(audit_quote="Specifying a particular compiler version"), corpus)
        self.assertTrue(r["audit_quote_ok"]); self.assertEqual(r["audit_match"], "ignoring spacing")


class ImportTree(unittest.TestCase):
    def test_follows_target_and_remaps_only(self):
        sources = {
            "lib/core/src/Pool.sol": 'import {X} from "./X.sol";\nimport "core/Y.sol";',
            "lib/core/src/X.sol": "", "lib/core/src/Y.sol": "",
            "src/Pool.sol": "// stale duplicate copy",
        }
        keep, missing = sourcify.import_tree(sources, "lib/core/src/Pool.sol", [":core/=lib/core/src/"])
        self.assertEqual(keep, ["lib/core/src/Pool.sol", "lib/core/src/X.sol", "lib/core/src/Y.sol"])
        self.assertEqual(missing, [])


class Clean(unittest.TestCase):
    def test_drops_watermark_letters(self):
        self.assertEqual(documents.clean("Finding\n  D\nR\nText   here"), "Finding\nText here")


class Score(unittest.TestCase):
    def test_match_by_id_and_address(self):
        f = [{"audit": "chainsecurity", "finding_id": "CS-SBOLD-013", "title": "", "address": "0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11", "verdict": "FIXED"}]
        s = score.score(f, ["k3-sbold"])
        row = [r for r in s["rows"] if r["finding"] == "CS-SBOLD-013"][0]
        self.assertTrue(row["correct"])


class Gate(unittest.TestCase):
    def test_unverified_overturn_is_reverted(self):
        f = {"verdict": "STILL LIVE", "file": "x", "code_quote": "made up", "audit_quote": "a", "reason": "r",
             "check": {"verified": False}, "pass1_check": {"verified": True},
             "pass1": {"verdict": "FIXED", "file": "A.sol", "code_quote": "ok", "audit_quote": "a", "reason": "p1"}}
        res = {"meta": {"pass2": {"overturned": 1}}, "findings": [f]}
        self.assertEqual(gate.apply(res), 1)
        self.assertEqual(f["verdict"], "FIXED"); self.assertEqual(res["meta"]["pass2"]["overturned_confirmed"], 0)

    def test_verified_overturn_stands(self):
        f = {"verdict": "CHANGED", "check": {"verified": True}, "pass1": {"verdict": "FIXED"}}
        self.assertEqual(gate.apply({"meta": {"pass2": {"overturned": 1}}, "findings": [f]}), 0)
        self.assertEqual(f["verdict"], "CHANGED")

if __name__ == "__main__":
    unittest.main()
