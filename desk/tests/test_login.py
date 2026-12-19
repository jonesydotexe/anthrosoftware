import sys
import tempfile
import unittest
from pathlib import Path
BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "deploy/debian"))
from login import Native, NATIVE, register, registration_paths

class NativeTests(unittest.TestCase):
    def test_registration_and_removal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            xfce = root / "usr/share/xsessions/xfce.desktop"
            xfce.parent.mkdir(parents=True)
            xfce.write_text("unchanged")
            register(root)
            register(root)
            for path, text, mode in registration_paths(root):
                self.assertEqual(path.read_text(), text)
                self.assertEqual(path.stat().st_mode & 0o777, mode)
            register(root, remove=True)
            self.assertEqual(xfce.read_text(), "unchanged")

    def test_registration_refuses_unrelated(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = registration_paths(root)[1][0]
            path.parent.mkdir(parents=True)
            path.write_text("another session")
            with self.assertRaises(ValueError):
                register(root)
            self.assertFalse(registration_paths(root)[0][0].exists())

    def test_native_install_rollback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            build = root / "build"
            build.mkdir()
            for name in NATIVE:
                path = build / name
                path.write_text("synthetic")
                path.chmod(0o755)
            native = Native(root / "home")
            (build / "desk-dmenu").write_text("synthetic launcher")
            (build / "desk-dmenu").chmod(0o755)
            (build / "desk-dmenu.LICENSE").write_text("synthetic notice")
            first = native.install(build)
            (build / "desk-colors").write_text("#101010 #ffffff")
            second = native.install(build)
            self.assertNotEqual(first, second)
            self.assertTrue((native.root / "current/desk/bin/desk-launch").is_file())
            self.assertTrue((native.root / "current/build/dwm").stat().st_mode & 0o111)
            self.assertTrue((native.root / "current/desk/bin/desk-dmenu").stat().st_mode & 0o111)
            self.assertEqual((native.root / "current/build/desk-dmenu.LICENSE").read_text(), "synthetic notice")
            native.rollback()
            self.assertTrue(native.target("current").endswith(first))
            native.uninstall()
            self.assertIsNone(native.target("current"))
