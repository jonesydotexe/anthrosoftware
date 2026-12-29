"""Exercise the real gate without a token, network or publication."""
from pathlib import Path
import unittest

from release_gate import REQUIRED, check

ROOT = Path(__file__).resolve().parents[1] / ".github/workflows"


class ReleaseTests(unittest.TestCase):
    def test_decisions(self):
        good = {name: {"result": "success"} for name in REQUIRED}
        check(good)
        for name in REQUIRED:
            for status in ("failure", "cancelled", "skipped", "pending", None):
                with self.subTest(job=name, status=status), self.assertRaises(SystemExit):
                    check({**good, name: {"result": status}})
            with self.assertRaises(SystemExit):
                check({k: v for k, v in good.items() if k != name})
        for invalid in (None, [], {}, {**good, "unexpected": {}}):
            with self.assertRaises(SystemExit):
                check(invalid)

    def test_wiring(self):
        workflow = (ROOT / "validate.yml").read_text()
        gate = workflow.split("  release-gate:\n")[1]
        self.assertIn("needs: [" + ", ".join(REQUIRED) + "]", gate)
        self.assertIn("RESULTS: ${{ toJSON(needs) }}", gate)
        self.assertIn("run: python3 tests/release_gate.py", gate)
        self.assertNotIn("continue-on-error:", workflow)
        self.assertIn("python tests/composite_browser.py", workflow)
        self.assertIn("python3 scripts/composite_pages.py", workflow)
        manual = (ROOT / "pages.yml").read_text()
        self.assertIn("uses: ./.github/workflows/validate.yml", manual)
        self.assertIn("needs: publication-control", manual)
        self.assertIn("default: false", manual)
        self.assertIn("needs: [validate, stage]", manual)
        self.assertIn("github.ref == 'refs/heads/main' && github.ref_protected", manual)
        self.assertIn("inputs.publish == true && github.run_attempt == '1'", manual)
        self.assertIn("ANTHRO_PAGES_APPROVED_RELEASE", manual)
        self.assertIn("python3 scripts/release_control.py verify", workflow)
        self.assertIn("artifact-ids: ${{ needs.composite.outputs.review_artifact_id }}", workflow)
        for forbidden in ("actions/deploy-pages@", "actions/upload-pages-artifact@", "pages: write", "id-token: write"):
            self.assertNotIn(forbidden, workflow)
        self.assertEqual(workflow.count("merge-multiple: true"), 1)
        self.assertEqual(manual.count("merge-multiple: true"), 2)
        self.assertEqual(manual.count("actions/deploy-pages@"), 1)
        self.assertEqual(manual.count("pages: write"), 1)
        self.assertEqual(manual.count("id-token: write"), 1)
        self.assertNotIn("  push:", manual)
        self.assertNotIn("  pull_request:", manual)
        self.assertLess(manual.index("python3 scripts/release_control.py authorize"), manual.index("actions/deploy-pages@"))


if __name__ == "__main__":
    unittest.main()

