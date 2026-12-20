"""Offline tests for screenshot path, privacy and cancellation."""
import importlib.machinery
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader("capture", str(Path(__file__).resolve().parents[1] / "bin/desk-capture"))
spec = importlib.util.spec_from_loader(loader.name, loader)
capture = importlib.util.module_from_spec(spec)
loader.exec_module(capture)

class CaptureTests(unittest.TestCase):
    def test_relative_override_rejected(self):
        with patch.dict(os.environ, {"DESK_SCREENSHOT_DIR": "relative"}):
            with self.assertRaises(ValueError):
                capture.destination()

    def test_private_local_file_and_unique_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "pictures dir"
            def fake_run(argv):
                self.assertEqual(argv[:2], ["scrot", "-u"])
                Path(argv[-1]).write_bytes(b"test png")
                return type("Result", (), {"returncode": 0})()
            with patch.dict(os.environ, {"DISPLAY": ":99"}), patch.object(capture.shutil, "which", return_value="/usr/bin/scrot"), patch.object(capture.subprocess, "run", side_effect=fake_run):
                first = capture.capture("window", root)
                second = capture.capture("window", root)
            self.assertNotEqual(first, second)
            self.assertEqual(first.stat().st_mode & 0o777, 0o600)
            self.assertEqual(set(root.iterdir()), {first, second})

    def test_cancel_removes_partial_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def fake_run(argv):
                self.assertEqual(argv[:2], ["scrot", "-s"])
                Path(argv[-1]).write_bytes(b"partial")
                return type("Result", (), {"returncode": 1})()
            with patch.dict(os.environ, {"DISPLAY": ":99"}), patch.object(capture.shutil, "which", return_value="/usr/bin/scrot"), patch.object(capture.subprocess, "run", side_effect=fake_run):
                self.assertIsNone(capture.capture("region", root))
            self.assertEqual(list(root.iterdir()), [])

    def test_display_required(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {"DISPLAY": ""}):
            with self.assertRaises(ValueError):
                capture.capture("screen", Path(tmp))
