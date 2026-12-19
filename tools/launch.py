"""Model logical sessions for registered CLI tools."""
import json
from pathlib import Path
from tools.fields import mapping, require, text


def launch(op, obj):
    app = text(obj.get("application_id"))
    registry = json.loads((Path(__file__).resolve().parents[1] / "core/taxonomy.json").read_text("utf8"))
    known = {c["name"] for d in registry["domains"] for c in d["categories"]}
    require(app in known)
    state = mapping(obj.get("lifecycle_action", {}))
    require(state.keys() <= known and all(s in ("open", "active", "paused") for s in state.values()))
    require(list(state.values()).count("active") <= 1)
    sessions = state.copy()
    if op == "open":
        require(app not in state)
        sessions[app] = "open"
    elif op == "close":
        require(app in state)
        del sessions[app]
    else:
        if op == "start":
            require(state.get(app) in (None, "open"))
        elif op == "resume":
            require(state.get(app) == "paused")
        else:
            require(app in state and state[app] != "active" and "active" in state.values())
        for name, status in state.items():
            if status == "active":
                sessions[name] = "paused"
        sessions[app] = "active"
    return {"session_id": app, "session_state": sessions}
