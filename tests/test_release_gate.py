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
        gate, deploy = workflow.split("  release-gate:\n")[1].split("  deploy:\n")
        self.assertIn("needs: [" + ", ".join(REQUIRED) + "]", gate)
        self.assertIn("RESULTS: ${{ toJSON(needs) }}", gate)
        self.assertIn("run: python3 tests/release_gate.py", gate)
        self.assertIn("needs: release-gate\n", deploy)
        self.assertIn("success() && needs.release-gate.result == 'success'", deploy)
        self.assertIn("github.ref == 'refs/heads/main'", deploy)
        self.assertIn("github.event_name == 'push' || github.event_name == 'workflow_dispatch'", deploy)
        self.assertNotIn("continue-on-error:", workflow)
        self.assertLess(deploy.index("git/ref/heads/main"), deploy.index("actions/deploy-pages@"))
        manual = (ROOT / "pages.yml").read_text()
        self.assertIn("uses: ./.github/workflows/validate.yml", manual)
        self.assertNotIn("actions/deploy-pages@", manual)


if __name__ == "__main__":
    unittest.main()
