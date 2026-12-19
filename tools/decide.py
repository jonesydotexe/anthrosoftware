"""Record a ranked choice without applying any external action."""


def labels(items):
    return (isinstance(items, list)
            and all(isinstance(s, str) and s.strip() for s in items)
            and len(items) == len(set(items)))


def decide(operation, obj):
    options = obj.get("options")
    conditions = obj.get("constraints", {})
    reason = obj.get("rationale", "")
    if not labels(options) or not options:
        raise ValueError("expected unique option IDs")
    if (not isinstance(conditions, dict) or not conditions.keys() <= set(options)
            or not all(labels(items) for items in conditions.values())):
        raise ValueError("expected option IDs mapped to unresolved conditions")
    if not isinstance(reason, str) or (not reason.strip() and
                                        (operation != "select" or "rationale" in obj)):
        raise ValueError("expected a rationale")

    pending = {key: conditions[key] for key in options if conditions.get(key)}
    choice = None
    if operation == "select":
        choice = next((key for key in options if key not in pending), None)
        status = "selected" if choice is not None else "deferred"
        reason = reason or ("First eligible option" if choice else "All options blocked")
    elif operation == "defer":
        status = "deferred"
    elif operation in ("accept", "reject", "commit"):
        if len(options) != 1:
            raise ValueError("one explicit target required")
        choice = options[0]
        if choice in pending and operation != "reject":
            raise ValueError("unresolved conditions")
        status = {"accept": "accepted", "reject": "rejected", "commit": "committed"}[operation]
    else:
        raise ValueError("unknown operation")
    return {"decision": {"status": status, "option": choice, "rationale": reason},
            "unresolved_conditions": pending}
