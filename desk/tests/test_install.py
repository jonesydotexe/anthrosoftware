import shutil
import sys
import tempfile
import unittest
from pathlib import Path
BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
from install import Deployment, FILES

class DeploymentTests(unittest.TestCase):
    def test_install_rollback_uninstall(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            d = Deployment(root / "prefix")
            first = d.install(BASE)
            copy = root / "copy"
            for name in FILES:
                dst = copy / name
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(BASE / name, dst)
            (copy / "manifest.toml").write_text('id = "test"')
            second = d.install(copy)
            self.assertNotEqual(first, second)
            self.assertEqual(d.rollback(), first)
            self.assertTrue(d.status()["current"].endswith(first))
            d.uninstall()
            self.assertFalse((d.bin / "desk-preview").exists())
            self.assertTrue((d.releases / first).exists())

    def test_refuse_unrelated_launcher(self):
        with tempfile.TemporaryDirectory() as directory:
            d = Deployment(Path(directory))
            d.bin.mkdir()
            unrelated = d.bin / "desk-preview"
            unrelated.write_text("my own script")
            with self.assertRaises(ValueError):
                d.install(BASE)
            self.assertEqual(unrelated.read_text(), "my own script")
