import sys
import tempfile
import unittest
from pathlib import Path
BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "deploy/debian"))
from doctor import amd64_elf, check_build, check_installed, check_registration, inspect
from login import Native, register, registration_paths

class DoctorTests(unittest.TestCase):
    def build(self, path):
        path.mkdir()
        for name in ("dwm", "desk-panel"):
            (path / name).write_bytes(b"\x7fELF\x02\x01" + b"\0" * 12 + b"\x3e\x00")
            (path / name).chmod(0o755)
        (path / "desk-colors").write_text("#101010 #dedede")
        (path / "LICENSE").write_text("synthetic unit test")
        return path

    def test_candidate_and_wrong_architecture(self):
        with tempfile.TemporaryDirectory() as tmp:
            build = self.build(Path(tmp) / "build")
            self.assertTrue(amd64_elf(build / "dwm"))
            self.assertEqual(len(check_build(build)), 20)
            (build / "dwm").write_bytes(b"not executable format")
            with self.assertRaises(ValueError):
                check_build(build)

    def test_release_integrity_and_read_only_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home = root / "home"
            with self.assertRaises(ValueError):
                check_installed(home)
            self.assertFalse(home.exists())
            build = self.build(root / "build")
            native = Native(home)
            (build / "desk-dmenu").write_bytes((build / "dwm").read_bytes())
            (build / "desk-dmenu").chmod(0o755)
            (build / "desk-dmenu.LICENSE").write_text("synthetic notice")
            expected = native.install(build)
            self.assertEqual(check_installed(home), expected)
            (native.root / "current/build/desk-colors").write_text("changed")
            with self.assertRaises(ValueError):
                check_installed(home)

    def test_registration_integrity(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with self.assertRaises(ValueError):
                check_registration(root)
            register(root)
            check_registration(root)
            registration_paths(root)[0][0].chmod(0o777)
            with self.assertRaises(ValueError):
                check_registration(root)

    def test_report_refuses_missing_install_without_writing(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home = root / "home"
            report = inspect(home, root=root, display=False)
            self.assertFalse(report["ready"])
            self.assertFalse(home.exists())
            self.assertTrue(any(row["check"] == "native setup" and row["state"] == "fail"
                                for row in report["checks"]))
