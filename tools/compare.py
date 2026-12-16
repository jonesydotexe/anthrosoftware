"""Compare two collections by exact, unique identifiers."""
from decimal import Decimal


def index(rows, field):
    if not isinstance(rows, list):
        raise ValueError("expected collection")
    found = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("expected object")
        key = row.get(field)
        if type(key) not in (str, int) or key == "" or key in found:
            raise ValueError("invalid or duplicate identifier")
        found[key] = row
    return found


def equal(a, b):
    if type(a) in (int, Decimal) and type(b) in (int, Decimal):
        return a == b
    if type(a) is not type(b):
        return False
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(equal(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(equal(x, y) for x, y in zip(a, b))
    return a == b


def compare(operation, obj):
    field, records = obj.get("match_key"), obj.get("records")
    if not isinstance(field, str) or not field or not isinstance(records, list) or len(records) != 2:
        raise ValueError("expected match_key and two collections")
    left, right = (index(rows, field) for rows in records)
    common = [k for k in left if k in right]
    if operation == "match":
        return {"matches": common}
    removed = [k for k in left if k not in right]
    if operation == "eliminate":
        return {"differences": removed}
    added = [k for k in right if k not in left]
    changed = []
    for key in common:
        a, b = left[key], right[key]
        fields = sorted(k for k in a.keys() | b.keys()
                        if k not in a or k not in b or not equal(a[k], b[k]))
        if fields:
            changed.append({"key": key, "fields": fields})
    if operation == "distinguish":
        return {"differences": changed}
    if operation == "test":
        return {"matches": not (added or removed or changed)}
    if operation == "contrast":
        return {"differences": {"added": added, "removed": removed,
                                "changed": [item["key"] for item in changed]}}
    raise ValueError("unsupported operation")
