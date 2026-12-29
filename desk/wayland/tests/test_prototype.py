"""Offline build and reversible-deployment tests. No compositor or host writes."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[1]


class Prototype(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name) / "user home"
        self.home.mkdir()
        self.config = self.home / "custom config"
        self.env = dict(os.environ, HOME=str(self.home), XDG_CONFIG_HOME=str(self.config))
        self.target = self.config / "anthro-desk-wayland"

    def run_install(self, *args, ok=True):
        result = subprocess.run(["sh", str(HERE / "scripts/install.sh"), *args],
                                env=self.env, capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, ok, result.stdout + result.stderr)
        return result.stdout

    def test_registry_and_theme(self):
        self.run_install("install")
        registry = (self.target / "registry.js").read_text().splitlines()
        canonical = json.loads((ROOT / "core/taxonomy.json").read_text())["domains"]
        generated = json.loads(registry[1].removeprefix("var domains = "))
        self.assertEqual(generated, canonical)
        self.assertEqual(sum(len(a["operations"]) for d in generated for a in d["categories"]), 125)
        palette = json.loads(registry[2].removeprefix("var theme = "))
        self.assertEqual(palette["bg"], "#101010")
        self.assertEqual(palette["accent"], next(d["color"] for d in canonical if d["product"] == "desk"))
        self.assertNotIn("@", (self.target / "hyprland.lua").read_text())

    def test_upgrade_rollback_uninstall_restore(self):
        self.run_install("install")
        (self.target / "custom").write_text("personal change")
        result = self.run_install("install", "light")
        snapshot = result.split("Backup: ")[1].splitlines()[0]
        self.assertEqual((self.target / "theme").read_text().strip(), "light")
        self.assertIn("#f5f5f5", (self.target / "registry.js").read_text())
        self.run_install("rollback", snapshot)
        self.assertEqual((self.target / "custom").read_text(), "personal change")
        self.assertEqual((self.target / "theme").read_text().strip(), "dark")
        result = self.run_install("uninstall")
        snapshot = result.split("Backup: ")[1].splitlines()[0]
        self.assertFalse(self.target.exists())
        self.run_install("rollback", snapshot)
        self.assertEqual((self.target / "custom").read_text(), "personal change")

    def test_unmanaged_and_symlink_refused(self):
        self.target.mkdir(parents=True)
        (self.target / "keep").write_text("keep")
        self.run_install("install", ok=False)
        self.run_install("uninstall", ok=False)
        self.assertEqual((self.target / "keep").read_text(), "keep")
        (self.target / "keep").unlink()
        self.target.rmdir()
        self.target.symlink_to(self.home)
        self.run_install("install", ok=False)
        self.assertTrue(self.target.is_symlink())

    def test_default_and_relative_xdg(self):
        self.env["XDG_CONFIG_HOME"] = "relative"
        self.run_install("install")
        self.assertTrue((self.home / ".config/anthro-desk-wayland/shell.qml").exists())
        self.assertFalse(self.config.exists())

    def test_invalid_and_locked(self):
        self.run_install("install", "bogus", ok=False)
        self.assertFalse(self.target.exists())
        self.run_install("rollback", "../escape", ok=False)
        self.config.mkdir(exist_ok=True)
        (self.config / ".anthro-desk-wayland.lock").mkdir()
        self.run_install("install", ok=False)

    def test_existing_hypr_and_quickshell_untouched(self):
        for name in ("hypr", "quickshell"):
            directory = self.config / name
            directory.mkdir(parents=True)
            (directory / "keep").write_text(name)
        self.run_install("install")
        self.run_install("uninstall")
        for name in ("hypr", "quickshell"):
            self.assertEqual((self.config / name / "keep").read_text(), name)

    def test_shell_syntax(self):
        for path in [HERE / "scripts/install.sh", * (HERE / "config").glob("*.sh")]:
            subprocess.run(["sh", "-n", str(path)], check=True)

    def test_start_refuses_graphical_session(self):
        self.run_install("install")
        result = subprocess.run(["sh", str(self.target / "start.sh")], env=dict(self.env, WAYLAND_DISPLAY="wayland-test"), capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("spare TTY", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
