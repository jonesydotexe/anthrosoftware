"""Dispatch approved local transformations only."""
from tools.fields import mapping, require, text
from tools.work import work
from tools.compare import compare
from tools.assess import assess

TOOLS = {
    "work": (work, ("write", "edit", "calculate", "process", "produce"), {"document", "instructions"}),
    "compare": (compare, ("match", "contrast", "distinguish", "test", "eliminate"), {"records", "match_key"}),
    "assess": (assess, ("observe", "identify", "measure", "estimate", "evaluate"), {"observations", "criteria"}),
}


def command(op, obj):
    name = text(obj.get("tool_id"))
    action = text(obj.get("operation"))
    require(name in TOOLS)
    fn, operations, allowed = TOOLS[name]
    require(action in operations)
    args = obj.get("arguments", {})
    if op == "direct":
        require(args == {})
        result = {"route": [name, action], "fields": sorted(allowed)}
    elif op == "control":
        mapping(args, ["paused"])
        require(type(args.get("paused")) is bool)
        result = {"queue": "paused" if args["paused"] else "ready"}
    elif op == "stop":
        require(isinstance(args, list))
        result = {"pending": [], "cancelled": len(args)}
    elif op == "automate":
        require(isinstance(args, list) and len(args) <= 100)
        result = [fn(action, mapping(row, allowed)) for row in args]
    else:
        result = fn(action, mapping(args, allowed))
    return {"result": result, "exit_status": 0}
