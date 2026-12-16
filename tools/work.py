"""Text transformations and explicit integer arithmetic."""
from tools.fields import integer, mapping, require, text


def work(op, obj):
    doc = obj.get("document")
    require(isinstance(doc, str))
    fields = {"write": ["append"], "edit": ["find", "replace"], "calculate": ["operator"],
              "process": ["mode"], "produce": ["title"]}
    p = mapping(obj.get("instructions"), fields[op])
    if op == "write":
        result = doc + text(p.get("append"))
    elif op == "edit":
        require(isinstance(p.get("replace"), str))
        result = doc.replace(text(p.get("find")), p["replace"])
    elif op == "calculate":
        values = [integer(int(x)) for x in doc.split()]
        require(values)
        functions = {"sum": sum, "min": min, "max": max}
        key = text(p.get("operator"))
        require(key in functions)
        result = str(functions[key](values))
    elif op == "process":
        mode = p.get("mode")
        require(mode in ("sort", "unique", "trim"))
        lines = doc.splitlines()
        result = "\n".join(sorted(lines) if mode == "sort" else
                           dict.fromkeys(lines) if mode == "unique" else [x.strip() for x in lines])
    else:
        title = text(p.get("title"))
        require(len(title.splitlines()) == 1)
        result = "# " + title + "\n\n" + doc.rstrip() + "\n"
    return {"revised_document": result, "diagnostics": {"characters": len(result), "words": len(result.split())}}
