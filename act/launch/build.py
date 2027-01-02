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


def render(local=False):
    template = (HERE / "index.html.in").read_text("utf8")
    data = json.dumps(dict(model(), local=local), ensure_ascii=True).replace("<", r"\u003c")
    if local:
        # The shared server supplies the strict CSP on all served responses.
        policy = ""
        style = '<link rel="stylesheet" href="/launch/launch.css">'
        script = '<script src="/launch/launch.js"></script>'
    else:
        policy = ('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
                  'script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; '
                  'base-uri \'none\'; form-action \'none\'">')
        style = "<style>" + (HERE / "launch.css").read_text("utf8") + "</style>"
        script = "<script>" + (HERE / "launch.js").read_text("utf8") + "</script>"
    return (template.replace("@@STYLE@@", style).replace("@@SCRIPT@@", script)
            .replace("@@POLICY@@", policy).replace("@@MODEL@@", data))


if __name__ == "__main__":
    sys.stdout.buffer.write(render().encode("utf8"))
