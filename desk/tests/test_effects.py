import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from effects import DEFAULT, Effects, changed, configure, load, save

class Tests(unittest.TestCase):
    def test_each_independent_flag(self):
        for name in DEFAULT:
            state = changed(DEFAULT, f"effects {name} on")
            self.assertEqual(sum(state.values()), 1)
            self.assertTrue(state[name])
            self.assertEqual(changed(state, f"effects {name} off"), DEFAULT)

    def test_presets(self):
        enhanced = changed(DEFAULT, "profile enhanced")
        self.assertTrue(all(enhanced.values()))
        self.assertEqual(changed(enhanced, "profile minimal"), DEFAULT)
        self.assertEqual(changed(enhanced, "effects all off"), DEFAULT)

    def test_config(self):
        text = configure(changed(DEFAULT, "profile enhanced"))
        self.assertIn("corner-radius = 6", text)
        self.assertIn("shadow = true", text)
        self.assertIn('triggers = ["open"]', text)
        self.assertIn('triggers = ["close"]', text)
        self.assertNotIn("geometry-change", text)
        self.assertIn("!fullscreen", text)
        self.assertNotIn("animations = ", configure(DEFAULT))

    def test_persistence(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "config" / "effects.json"
            self.assertEqual(load(path), DEFAULT)
            on = changed(DEFAULT, "effects corners on")
            save(path, on)
            self.assertEqual(load(path), on)
            path.write_text('{"corners": 1}')
            with self.assertRaises(ValueError):
                load(path)

    def test_disabled_never_spawns_picom(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with patch("effects.subprocess.Popen") as popen:
                controller = Effects(root / "state.json", root, {})
                controller.apply(DEFAULT)
                self.assertFalse(controller.status()["compositor_running"])
                popen.assert_not_called()

    def test_bad_request(self):
        for value in ("effects", "effects unknown on", "profile custom", "status; exit"):
            with self.assertRaises(ValueError):
                changed(DEFAULT, value)

if __name__ == "__main__":
    unittest.main()
