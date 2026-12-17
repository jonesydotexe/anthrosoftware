import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
source = ROOT / "desk/config/dwm/build.py"
import sys
sys.path.insert(0, str(source.parent))
spec = importlib.util.spec_from_file_location("deskbuild", source)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class ThemeTests(unittest.TestCase):
    def test_tokens(self):
        css = ":root{--bg:#101010;--fg:#dedede;--border:#414141;--purpose:#a8a29e} :root.light{--bg:#f5f5f5;--fg:#202020;--border:#b0b0b0}"
        template = "@BG@ @FG@ @BORDER@ @ACCENT@"
        self.assertEqual(module.render(css, template, "dark"), "#101010 #dedede #414141 #a8a29e")
        self.assertEqual(module.render(css, template, "light"), "#f5f5f5 #202020 #b0b0b0 #a8a29e")
