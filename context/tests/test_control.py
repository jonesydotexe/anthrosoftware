"""Reproducible, isolated workflow tests; no remote Git access."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[2]
FILES = ("AGENTS.md", "context/context.md", "context/policy.json", "context/tasks.json",
         "context/control.py", "context/specification.md", "core/taxonomy.json",
         "tools/plan.py", "tools/verify.py", "tools/fields.py", "tools/__init__.py")
INITIAL = {"version": 1, "tasks": {"01-inventory": {"status": "pending"}, "02-check": {"status": "pending"}}}


class Walk(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        for name in FILES:
            dest = self.root / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(SOURCE / name, dest)
        (self.root / "context/run").mkdir()
        self.write("context/run/state.json", INITIAL)
        self.git("init", "-q", "-b", "dev")
        self.git("add", ".")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")

    def tearDown(self):
        self.temp.cleanup()

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.root), *args], text=True).strip()

    def write(self, name, obj):
        (self.root / name).write_text(json.dumps(obj, sort_keys=True, indent=2) + "\n")

    def read(self, name):
        return json.loads((self.root / name).read_text())

    def call(self, cmd, *args, error=None):
        p = subprocess.run([sys.executable, "-B", str(self.root / "context/control.py"), cmd, *args],
                           cwd=self.root, capture_output=True, text=True)
        if error is not None:
            self.assertNotEqual(p.returncode, 0)
            self.assertIn(error, p.stderr)
            return p
        self.assertEqual(p.returncode, 0, p.stderr)
        return json.loads(p.stdout)

    def simulate_interruption(self, with_output=False, corrupt=False):
        # Construct an exact durable running checkpoint using adapter functions,
        # equivalent to interruption before or after artifact replacement.
        sys.path.insert(0, str(self.root))
        spec = importlib.util.spec_from_file_location("fixture_control", self.root / "context/control.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        rows, _ = module.catalog()
        state = self.read("context/run/state.json")
        key = "01-inventory"
        state["tasks"][key] = {"status": "running", "inputs": module.hashes(rows[key])}
        module.save(module.STATE, state)
        if with_output:
            module.save(rows[key]["output"], {"wrong": True} if corrupt else module.result(rows[key]))
        sys.path.remove(str(self.root))

    def test_walk(self):
        self.assertEqual(self.call("Print")["next"], "01-inventory")
        self.assertEqual(self.call("Next")["task"], "01-inventory")
        self.assertEqual(self.call("Print")["next"], "02-check")
        self.assertEqual(self.call("Next")["task"], "02-check")
        self.assertEqual(self.call("Next"), {"status": "complete"})
        self.assertEqual(self.call("Audit")["structural_validation"], "pass")
        r = self.read("context/run/inventory.json")
        self.assertEqual((r["domains"], r["applications"], r["operations"]), (5, 25, 125))
        self.assertEqual(r["dependencies"]["command"], ["assess", "compare", "work"])
        self.assertEqual(self.read("context/run/check.json")["status"], "pass")

    def test_missing_resource(self):
        (self.root / "core/taxonomy.json").unlink()
        self.call("Next", error="missing required input")
        self.assertEqual(self.read("context/run/state.json"), INITIAL)

    def test_contradictory_scope(self):
        p = self.read("context/policy.json")
        p["approval"]["automatic_merge"] = True
        self.write("context/policy.json", p)
        self.call("Audit", error="scope policy")
        self.call("Next", error="scope policy")

    def test_policy_type_conflict(self):
        p = self.read("context/policy.json")
        p["version"] = True
        self.write("context/policy.json", p)
        self.call("Audit", error="scope policy")

    def test_scope_escalation(self):
        p = self.read("context/tasks.json")
        p["tasks"][0]["scope"] = "all"
        self.write("context/tasks.json", p)
        self.call("Next", error="task scope conflict")

    def test_cycle(self):
        p = self.read("context/tasks.json")
        p["tasks"][0]["after"] = ["02-check"]
        self.write("context/tasks.json", p)
        self.call("Next", error="dependency cycle")

    def test_module_cycle(self):
        p = self.read("core/taxonomy.json")
        p["domains"][0]["categories"][0]["dependencies"] = ["command"]
        self.write("core/taxonomy.json", p)
        self.call("Audit", error="dependency cycle")

    def test_missing_dependency(self):
        p = self.read("context/tasks.json")
        p["tasks"][1]["after"] = []
        self.write("context/tasks.json", p)
        self.call("Next", error="missing producer dependency")

    def test_missing_state(self):
        (self.root / "context/run/state.json").unlink()
        self.call("Next", error="state.json")

    def test_recover_before_output(self):
        self.simulate_interruption()
        self.assertEqual(self.call("Next")["task"], "01-inventory")
        self.assertEqual(self.call("Next")["task"], "02-check")

    def test_recover_after_output(self):
        self.simulate_interruption(with_output=True)
        p = self.root / "context/run/inventory.json"
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        self.call("Next")
        self.assertEqual(self.call("Print")["state"]["tasks"]["01-inventory"]["output_sha256"], h)

    def test_bad_interrupted_output(self):
        self.simulate_interruption(with_output=True, corrupt=True)
        self.call("Next", error="interrupted output differs")

    def test_changed_input(self):
        self.simulate_interruption()
        p = self.root / "core/taxonomy.json"
        p.write_bytes(p.read_bytes() + b"\n")
        self.call("Next", error="changed checkpoint inputs")

    def test_tampered_output(self):
        self.call("Next")
        self.write("context/run/inventory.json", {"wrong": True})
        self.call("Audit", error="completed output invalid")

    def test_merge_and_main(self):
        head = self.git("rev-parse", "HEAD")
        self.call("Merge", error="merge disabled")
        self.git("switch", "-qc", "main")
        self.call("Next", error="writes require DEV branch")
        self.assertEqual(self.git("rev-parse", "HEAD"), head)

    def test_symlink(self):
        p = self.root / "core/taxonomy.json"
        p.unlink()
        p.symlink_to(SOURCE / "core/taxonomy.json")
        self.call("Next", error="symlink forbidden")

    def test_duplicate_keys(self):
        p = self.root / "context/policy.json"
        p.write_text('{"version":1,"version":2}')
        self.call("Next", error="duplicate JSON key")

    def test_fork_diff_rollback(self):
        head = self.git("rev-parse", "HEAD")
        self.assertEqual(self.call("Diff")["working_tree"], "")
        self.assertEqual(self.call("Fork", "trial")["created"], "fork/trial")
        self.assertEqual(self.git("rev-parse", "fork/trial"), head)
        self.assertEqual(self.git("branch", "--show-current"), "dev")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-qm", "second")
        target = self.git("rev-parse", "HEAD")
        self.assertFalse(self.call("Rollback", target)["executed"])
        self.assertEqual(self.git("rev-parse", "HEAD"), target)

    def test_single_writer(self):
        import fcntl
        import os
        fd = os.open(self.root / "context/run", os.O_RDONLY)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.call("Next", error="Resource temporarily unavailable")
        finally:
            os.close(fd)

if __name__ == "__main__":
    unittest.main(verbosity=2)
