"""Keyed joins of text records with explicit conflict reporting."""
from tools.fields import mapping, require, text


def connect(op, obj):
    sets = obj.get("datasets")
    require(isinstance(sets, list) and len(sets) == 2)
    keys = mapping(obj.get("field_mapping"), ["left", "right"])

    def index(rows, side):
        key = text(keys.get(side))
        require(isinstance(rows, list))
        table = {}
        for row in rows:
            mapping(row)
            require(all(isinstance(v, str) for v in row.values()))
            ident = text(row.get(key))
            require(ident not in table)
            table[ident] = row
        return table

    left, right = index(sets[0], "left"), index(sets[1], "right")
    common = sorted(left.keys() & right.keys())
    conflicts = [{"id": k, "field": field, "left": left[k][field], "right": right[k][field]}
                 for k in common for field in sorted(left[k].keys() & right[k].keys())
                 if left[k][field] != right[k][field]]
    if op == "link":
        records = common
    elif op in ("join", "integrate"):
        ids = common if op == "join" else sorted(left.keys() | right.keys())
        records = [{"id": k, "left": left.get(k), "right": right.get(k)} for k in ids]
    elif op == "merge":
        records = [dict(right.get(k, {}), **left.get(k, {})) for k in sorted(left.keys() | right.keys())]
    else:
        records = {"shared": len(common), "left_only": len(left)-len(common),
                   "right_only": len(right)-len(common), "conflicting_fields": len(conflicts)}
    return {"combined_records": records, "conflicts": conflicts}
