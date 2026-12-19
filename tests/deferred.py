"""Check deferred imports in a fresh isolated interpreter."""
from pathlib import Path
import runpy
import sys

root = Path(__file__).resolve().parents[1]
registry = runpy.run_path(str(root / "anthro"))["COMMANDS"]


def loaded():
    return {name for name in registry if "tools." + name in sys.modules}


assert not loaded(), loaded()
for n in (2, 3):
    row = {"document": f"1 {n}", "instructions": {"operator": "sum"}}
    assert registry["work"]("calculate", row)["revised_document"] == str(n + 1)
    assert loaded() == {"work"}
assert registry["command"]("execute", {
    "tool_id": "work", "operation": "calculate", "arguments": row
})["result"]["revised_document"] == "4"
assert loaded() == {"work", "command", "compare", "assess"}
print("Deferred imports and command dependencies passed")
