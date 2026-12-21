"""Exercise the upload boundary against the checkout and a disposable Git fixture."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import pages
import browser_runtime as runtime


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
                if path.as_posix() not in runtime.GENERATED:
                    expected = (ROOT / path).read_bytes()
                    if sys.platform == "win32":
                        expected = expected.replace(b"\r\n", b"\n")
                    self.assertEqual(file.read_bytes(), expected)
        self.assertTrue(runtime.GENERATED <= actual)
        sources = json.loads((self.out / runtime.BUNDLE).read_text("utf8"))
        self.assertEqual(set(sources), set(runtime.SOURCES))
        for name, source in sources.items():
            self.assertEqual(source, (ROOT / name).read_text("utf8"))
        for name, data in runtime.runtime_files():
            self.assertEqual((self.out / name).read_bytes(), data)
        worker = (ROOT / runtime.OFFLINE).read_text("utf8").encode()
        self.assertEqual((self.out / runtime.OFFLINE).read_bytes(), runtime.offline_worker(self.out, worker))
        self.assertEqual(actual, inventory)
        self.assertEqual(len(pages.PUBLIC), 39)
        self.assertTrue(set(pages.PUBLIC) <= actual)
        offline = {"apps/think/" + p for p in ("offline.mjs", "manifest.webmanifest", "sw.js",
                                                "think-192.png", "think-512.png")}
        self.assertEqual(pages.PWA, offline)
        if not pages.requires_pwa((self.out / "apps/think/index.html").read_bytes()):
            offline = set()
        self.assertEqual(actual & pages.PWA, offline)
        self.assertLessEqual(actual - set(pages.PUBLIC) - offline - runtime.GENERATED, {"apps/think/notes.mjs", "apps/think/discovery.mjs"})
        for name in actual:
            self.assertFalse(name.startswith(("tests/", "scripts/", "context/", "workstations/")))
            if name in offline or name in runtime.GENERATED:
                continue
            self.assertIn(Path(name).suffix, {".html", ".css", ".js", ".mjs", ".md", ".json"})
        workflow = (ROOT / ".github/workflows/validate.yml").read_text()
        self.assertEqual(workflow.count("actions/upload-pages-artifact@"), 1)
        self.assertIn("uses: actions/upload-pages-artifact@v3\n        with:\n          path: ${{ runner.temp }}/pages-public\n", workflow)
        self.assertIn("run: python3 tests/test_pages.py", workflow)

    def test_offline_inventory(self):
        import hashlib
        import json
        def git(*args):
            subprocess.run(["git", *args], cwd=self.root, check=True)
        def build(label):
            git("add", "apps")
            git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", label)
            return pages.stage(self.root / label, self.root)

        git("init", "-q")
        folder = self.root / "apps/think"
        folder.mkdir(parents=True)
        entry = folder / "index.html"
        with patch.object(pages, "PUBLIC", ("apps/think/index.html",)):
            entry.write_text("<title>Think</title>")
            (folder / "offline.mjs").write_text("export const enabled = true")
            (folder / "backup.think.json").write_text("private fixture")
            self.assertEqual(build("legacy"), set(pages.PUBLIC))
            entry.write_text('<link rel="manifest" href="manifest.webmanifest">')
            with self.assertRaisesRegex(ValueError, "entry points"):
                build("partial")
            entry.write_text(entry.read_text() + '<script type="module" src="offline.mjs"></script>')
            with self.assertRaisesRegex(ValueError, "Missing or non-regular"):
                build("missing")
            icons = ["think-192.png", "think-512.png"]
            for name in icons:
                (folder / name).write_bytes(b"fixture")
            (folder / "manifest.webmanifest").write_text(json.dumps({
                "scope": "./", "start_url": "./", "icons": [{"src": s} for s in icons]}))
            inventory = {}
            for name in ["index.html", "offline.mjs", "manifest.webmanifest", *icons]:
                key = "./" if name == "index.html" else name
                inventory[key] = hashlib.sha256((folder / name).read_bytes()).hexdigest()
            worker = folder / "sw.js"
            worker.write_text("const assets=" + json.dumps(inventory) + ";")
            self.assertEqual(build("complete"), set(pages.PUBLIC) | pages.PWA)
            (folder / "think-512.png").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "differs"):
                build("mixed")
            inventory["backup.think.json"] = "unexpected"
            (folder / "think-512.png").write_bytes(b"fixture")
            worker.write_text("const assets=" + json.dumps(inventory) + ";")
            with self.assertRaisesRegex(ValueError, "differs"):
                build("unexpected")
            self.assertFalse((self.root / "unexpected/apps/think/backup.think.json").exists())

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
        git("add", "-f", ".")
        # Exercise the committed symlink mode even without Windows symlink privileges.
        oid = subprocess.check_output(["git", "hash-object", "-w", "--stdin"],
                                      input=b"private.json", cwd=self.root).strip().decode()
        git("update-index", "--add", "--cacheinfo", f"120000,{oid},alias.html")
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
