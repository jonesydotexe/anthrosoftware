"""Retrieve text by cue while retaining stable source IDs."""
import re

from tools.fields import mapping, require, text


def close_word(a, b):
    """One edit or adjacent transposition, following Think discovery."""
    if len(a) < 3 or abs(len(a) - len(b)) > 1:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    if len(a) != len(b):
        return a[i + 1:] == b[i:] if len(a) > len(b) else a[i:] == b[i + 1:]
    return (a[i + 1:] == b[i + 1:] or
            (a[i:i + 2] == b[i:i + 2][::-1] and a[i + 2:] == b[i + 2:]))


def recall(op, obj):
    raw = obj.get("cue")
    fuzzy = isinstance(raw, dict)
    if fuzzy:
        require(op == "remember" and set(raw) == {"text", "fuzzy"} and raw["fuzzy"] is True)
        raw = text(raw["text"])
        require(re.fullmatch(r"[^\W_]{3,}", raw))
    cue = text(raw)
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
        def matches(value):
            body = value.casefold()
            return folded in body or (fuzzy and any(
                close_word(folded, word) for word in re.findall(r"[^\W_]+", body)))

        refs = sorted(k for k, v in data.items() if matches(v))
    values = [data[k] for k in refs]
    if op == "reconstruct":
        values = [" ".join(values)] if refs else []
    if op == "recount":
        values = [f"{k}: {data[k]}" for k in refs]
    return {"matches": values, "references": refs}
