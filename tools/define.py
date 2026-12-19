"""Format scoped glossary records from explicit source material."""
from tools.fields import mapping, require, strings, text


def define(op, obj):
    term = text(obj.get("term")).strip()
    ctx = mapping(obj.get("context"), ["scope", "meaning", "class", "contrast"])
    scope, meaning = text(ctx.get("scope")), text(ctx.get("meaning"))
    examples = strings(obj.get("examples", []))
    category = text(ctx.get("class", "unclassified"))
    if op == "name":
        result = {"label": term, "key": scope.casefold() + "/" + term.casefold()}
    elif op == "classify":
        require("class" in ctx)
        return {"classification": {"term": term, "scope": scope, "class": category}}
    elif op == "specify":
        result = {"term": term, "scope": scope, "meaning": meaning, "examples": examples}
    elif op == "explain":
        result = f"In {scope}, {term} means {meaning}."
        if examples:
            result += " Examples: " + ", ".join(examples) + "."
    else:
        result = {"meaning": meaning, "distinction": text(ctx.get("contrast"))}
    return {"definition": result, "classification": category}
