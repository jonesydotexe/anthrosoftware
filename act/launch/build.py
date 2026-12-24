"""Render an offline session preview using the registered Launch handler."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
from tools.launch import launch


def model():
    domains = json.loads((ROOT / "core/taxonomy.json").read_text("utf8"))["domains"]
    apps = {a["name"]: a for d in domains for a in d["categories"]}
    operations = apps["launch"]["operations"]
    # Every target has four possible states. At most one peer can be active.
    # Other open or paused peers are invariant, checked by the parity tests.
    transitions = {}
    for target in ("absent", "open", "paused", "active"):
        for peer in ("absent", "active"):
            if target == peer == "active":
                continue
            state = {k: v for k, v in (("work", target), ("plan", peer)) if v != "absent"}
            choices = transitions[target + "/" + peer] = {}
            for op in operations:
                try:
                    result = launch(op, {"application_id": "work", "lifecycle_action": state})
                except ValueError:
                    continue
                choices[op] = result["session_state"]
    return {"groups": {d["name"]: [a["name"] for a in d["categories"]] for d in domains},
            "purposes": {k: a["purpose"] for k, a in apps.items()},
            "operations": operations, "transitions": transitions}


if __name__ == "__main__":
    template = (HERE / "index.html.in").read_text("utf8")
    data = json.dumps(model(), ensure_ascii=True).replace("<", r"\u003c")
    sys.stdout.buffer.write(template.replace("@@MODEL@@", data).encode("utf8"))
