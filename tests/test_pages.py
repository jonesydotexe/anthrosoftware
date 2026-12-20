"""Exercise the upload boundary against the checkout and a disposable Git fixture."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pages


class PagesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.out = self.root / "public"

    def test_site(self):
        inventory = pages.stage(self.out)
        actual = set()
        for file in self.out.rglob("*"):
            self.assertFalse(file.is_symlink())
            if file.is_file():
                path = file.relative_to(self.out)
                actual.add(path.as_posix())
                self.assertEqual(file.read_bytes(), (ROOT / path).read_bytes())
        self.assertEqual(actual, inventory)
        self.assertEqual(len(pages.PUBLIC), 34)
        self.assertTrue(set(pages.PUBLIC) <= actual)
        self.assertLessEqual(actual - set(pages.PUBLIC), {"apps/think/notes.mjs", "apps/think/discovery.mjs"})
        for name in actual:
            self.assertFalse(name.startswith(("tests/", "scripts/", "context/", "workstations/")))
            self.assertIn(Path(name).suffix, {".html", ".css", ".js", ".mjs", ".md", ".json"})
        workflow = (ROOT / ".github/workflows/validate.yml").read_text()
        self.assertEqual(workflow.count("actions/upload-pages-artifact@"), 1)
        self.assertIn("uses: actions/upload-pages-artifact@v3\n        with:\n          path: ${{ runner.temp }}/pages-public\n", workflow)
        self.assertIn("run: python3 tests/test_pages.py", workflow)

    def test_runtime_graph(self):
        def git(*args):
            subprocess.run(["git", *args], cwd=self.root, check=True)
        git("init", "-q")
        folder = self.root / "apps/think"
        folder.mkdir(parents=True)
        entry = folder / "app.mjs"
        notes = folder / "notes.mjs"
        discovery = folder / "discovery.mjs"

        def build(label):
            git("add", "apps")
            git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", label)
            return pages.stage(self.root / label, self.root)

        with patch.object(pages, "PUBLIC", ("apps/think/app.mjs",)):
            entry.write_text("// import './notes.mjs';\nthrow Error('must never execute')")
            notes.write_text("export const id = 1")
            self.assertEqual(build("unused"), set(pages.PUBLIC))
            entry.write_text("import {\n id\n} from './discovery.mjs'")
            with self.assertRaisesRegex(ValueError, "discovery.mjs"):
                build("missing-direct")
            discovery.write_text("export {id} from './notes.mjs'")
            notes.unlink()
            with self.assertRaisesRegex(ValueError, "notes.mjs"):
                build("missing-transitive")
            notes.write_text("import './discovery.mjs'; export const id = 2")
            self.assertEqual(build("cycle"), set(pages.PUBLIC) | pages.CONDITIONAL)
            (folder / "private.mjs").write_text("export const secret = 1")
            entry.write_text("import './private.mjs'")
            with self.assertRaisesRegex(ValueError, "Unapproved"):
                build("unapproved")
            entry.write_text("import 'https://example.invalid/code.mjs'")
            with self.assertRaisesRegex(ValueError, "Unsupported"):
                build("remote")

    def test_unlisted_and_unsafe(self):
        def git(*args):
            subprocess.run(["git", *args], cwd=self.root, check=True)
        git("init", "-q")
        for name in ("index.html", ".env", "debug.js", "index.html.bak", "private.json",
                     "apps/think/tests/fixture.json", ".github/workflows/test.yml", "demos/fixtures.jsonl"):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(name)
        (self.root / "alias.html").symlink_to("private.json")
        git("add", "-f", ".")
        git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "fixture")
        (self.root / "index.html").write_text("uncommitted")
        with patch.object(pages, "PUBLIC", ("index.html",)):
            pages.stage(self.out, self.root)
            self.assertEqual(list(self.out.iterdir()), [self.out / "index.html"])
            self.assertEqual((self.out / "index.html").read_text(), "index.html")
            with self.assertRaises(FileExistsError):
                pages.stage(self.out, self.root)
        for i, name in enumerate(("alias.html", "missing.html", "../private.json", "/absolute", ".env", "apps")):
            with self.subTest(name=name), patch.object(pages, "PUBLIC", (name,)):
                with self.assertRaises(ValueError):
                    pages.stage(self.root / str(i), self.root)


if __name__ == "__main__":
    unittest.main()
