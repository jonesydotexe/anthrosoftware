"""Compute integer rectangles inside a bounded canvas."""
from math import isqrt
from tools.fields import mapping, pair, require, text


def arrange(op, obj):
    w, h = pair(obj.get("bounds"))
    surfaces = mapping(obj.get("surfaces"))
    require(surfaces and 0 < len(surfaces) <= 256)
    allowed = {"move": ["offset"], "resize": ["size"], "align": ["edge"],
               "tile": ["columns"], "group": ["origin", "gap"]}
    rules = mapping(obj.get("layout_rules", {}), allowed[op])
    pos, sizes = {}, {}
    n = len(surfaces)
    if op == "tile":
        cols = rules.get("columns", isqrt(n - 1) + 1)
        require(type(cols) is int and 1 <= cols <= n)
        rows = (n + cols - 1) // cols
    if op == "group":
        cursor, top = pair(rules.get("origin", [0, 0]))
        gap = rules.get("gap", 0)
        require(type(gap) is int and gap >= 0)
    for i, key in enumerate(sorted(surfaces)):
        text(key)
        rect = surfaces[key]
        require(isinstance(rect, list) and len(rect) == 4)
        x, y = pair(rect[:2])
        width, height = pair(rect[2:])
        require(width > 0 and height > 0)
        if op == "move":
            dx, dy = pair(rules.get("offset"))
            x, y = x + dx, y + dy
        elif op == "resize":
            width, height = pair(rules.get("size"))
        elif op == "align":
            edge = rules.get("edge")
            require(edge in ("left", "right", "top", "bottom"))
            if edge in ("left", "right"):
                x = 0 if edge == "left" else w - width
            else:
                y = 0 if edge == "top" else h - height
        elif op == "group":
            x, y = cursor, top
            cursor += width + gap
        else:
            r, c = divmod(i, cols)
            x, y = c*w//cols, r*h//rows
            width, height = (c+1)*w//cols - x, (r+1)*h//rows - y
        require(0 <= x < x+width <= w and 0 <= y < y+height <= h)
        pos[key], sizes[key] = [x, y], [width, height]
    return {"positions": pos, "sizes": sizes}
