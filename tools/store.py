"""Pure transformations of caller-owned text collections."""
from tools.fields import mapping, require, text


def store(op, obj):
    state = mapping(obj.get("collection"), ["items", "archive"])
    items = mapping(state.get("items", {})).copy()
    archive = mapping(state.get("archive", {})).copy()
    require(all(text(k) and isinstance(v, str) for group in (items, archive) for k, v in group.items()))
    key = text(obj.get("object_id"))
    fields = {"save": ["value", "replace"], "copy": ["to"], "delete": ["confirm"]}
    req = mapping(obj.get("storage_request", {}), fields.get(op, []))
    if op == "save":
        require(isinstance(req.get("value"), str) and type(req.get("replace", False)) is bool)
        require(key not in items or req.get("replace"))
        items[key] = req["value"]
    else:
        require(key in items)
    receipt = {"operation": op, "id": key}
    if op == "load":
        receipt["value"] = items[key]
    elif op == "copy":
        dest = text(req.get("to"))
        require(dest not in items)
        items[dest] = items[key]
    elif op == "archive":
        require(key not in archive)
        archive[key] = items.pop(key)
    elif op == "delete":
        require(req.get("confirm") == key)
        del items[key]
    return {"receipt": receipt, "object_state": {"items": items, "archive": archive}}
