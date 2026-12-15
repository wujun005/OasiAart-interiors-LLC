"""Runner regression tests, using intentionally bad inputs and isolated fake logs."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import run


class ReportTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_missing_or_skipped_method_cannot_pass_at_file_level(self):
        cases = run.cases_from("| ORD-01 | P0 | 业务 | 用户 | 准备 | 执行 | 结果 | api:OrderTest#pay web:cart |")
        suites = {"api": {"tests": [dict(file="OrderTest", name="other", status="pass")]},
                  "web": {"tests": [dict(file="cart", name="buy", status="skip")]}}
        row = run.match_cases(cases, suites)[0]
        self.assertFalse(row["ok"])
        self.assertEqual(row["missing"], ["api:OrderTest#pay"])
        self.assertEqual(row["failed"], ["web:cart"])
        suites["api"]["tests"].append(dict(file="OrderTest", name="pay", status="pass"))
        suites["web"]["tests"][0]["status"] = "pass"
        self.assertTrue(run.match_cases(cases, suites)[0]["ok"])

    def test_truncated_flutter_log_is_not_green(self):
        events = [dict(type="suite", suite=dict(path="test/cart_test.dart", id=3)),
                  dict(type="testStart", test=dict(id=1, suiteID=3, name="load")),
                  dict(type="testDone", testID=1, result="success", hidden=True)]
        log = self.root / "client.log"
        log.write_text("\n".join(map(json.dumps, events)))
        with self.assertRaises(RuntimeError):
            list(run.parse_app(log))
        events += [dict(type="testStart", test=dict(id=2, suiteID=3, name="checkout")),
                   dict(type="testDone", testID=2, result="success", skipped=True),
                   dict(type="done", success=True)]
        log.write_text("\n".join(map(json.dumps, events)))
        self.assertEqual([t["status"] for t in run.parse_app(log)], ["skip"])

    def test_missing_suite_is_a_blocker_even_with_successful_process(self):
        folder = self.root / "tests"
        folder.mkdir()
        (folder / "purchase.test.mjs").touch()
        (folder / "payment.test.mjs").touch()
        (self.root / "web.log").write_text(json.dumps(dict(file="purchase", name="buy", status="pass")))
        with patch.dict(run.REPOS, web=self.root), patch.object(run, "run_command", return_value=0):
            suite = run.run_suite("web", self.root)
        self.assertFalse(suite["ok"])
        self.assertIn("未收到测试结果 payment", suite["issues"])

    def test_maven_failure_error_and_skip_are_all_preserved(self):
        folder = self.root / "llc-api/target/surefire-reports"
        folder.mkdir(parents=True)
        (folder / "TEST-Order.xml").write_text('<testsuite>' + ''.join(
            '<testcase classname="p.OrderTest" name="op">' + child + '</testcase>'
            for child in ('<failure>amount</failure>', '<error/>', '<skipped/>', '')) + '</testsuite>')
        self.assertEqual([t["status"] for t in run.parse_maven(self.root)], ["fail", "fail", "skip", "pass"])

    def test_failure_cannot_inject_html(self):
        result = {"error": "</script><script>alert('failure')</script>"}
        run.publish(self.root, result)
        self.assertNotIn(result["error"], (self.root / "index.html").read_text())
        self.assertEqual(json.loads((self.root / "results.json").read_text()), result)

    def test_empty_or_duplicate_catalog_is_rejected(self):
        row = "| ORD-01 | P0 | 业务 | 用户 | 准备 | 执行 | 结果 | api:OrderTest |"
        for doc in ("", row + "\n" + row):
            with self.assertRaises(ValueError):
                run.cases_from(doc)


if __name__ == "__main__":
    unittest.main()
