"""Retrieve text by cue while retaining stable source IDs."""
from tools.fields import mapping, require, text


def recall(op, obj):
    cue = text(obj.get("cue"))
    data = mapping(obj.get("collection"))
    require(all(text(k) and isinstance(v, str) for k, v in data.items()))
    folded = cue.casefold()
    if op == "recognise":
        refs = sorted(k for k, v in data.items() if v.casefold() == folded)
    elif op == "retrieve":
        refs = [cue] if cue in data else []
    elif op in ("reconstruct", "recount"):
        refs = sorted(k for k in data if k.startswith(cue))
    else:
        refs = sorted(k for k, v in data.items() if folded in v.casefold())
    values = [data[k] for k in refs]
    if op == "reconstruct":
        values = [" ".join(values)] if refs else []
    if op == "recount":
        values = [f"{k}: {data[k]}" for k in refs]
    return {"matches": values, "references": refs}
