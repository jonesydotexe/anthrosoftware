"""Organise supplied notes without generating unsupported answers."""
from tools.fields import mapping, strings, text


def think(op, obj):
    question = text(obj.get("question"))
    ctx = mapping(obj.get("context", {}), ["alternatives", "assumptions", "evidence", "terms"])
    alternatives = strings(ctx.get("alternatives", []))
    assumptions = strings(ctx.get("assumptions", []))
    evidence = strings(ctx.get("evidence", []))
    terms = mapping(ctx.get("terms", {}))
    glossary = {text(k): text(v) for k, v in terms.items()}
    definitions = {k: v for k, v in glossary.items() if k.casefold() in question.casefold()}
    questions = []
    if op == "reason":
        ideas = [{"claim": a, "mentions": [e for e in evidence if a.casefold() in e.casefold()]}
                 for a in alternatives]
        questions = ["What evidence supports " + i["claim"] + "?" for i in ideas if not i["mentions"]]
    elif op == "consider":
        ideas = list(dict.fromkeys(alternatives))
        questions = ["What other explanations fit?"]
    elif op == "question":
        ideas = []
        questions = ["How could we test whether " + a + "?" for a in assumptions] or [question]
    elif op == "interpret":
        ideas = [f"{k}: {v}" for k, v in definitions.items()]
        if not ideas:
            questions = ["Which terms need defining?"]
    else:
        ideas = [{"question": question, "options": alternatives, "evidence": evidence,
                  "definitions": definitions}]
        if not evidence:
            questions.append("Which observations would answer this?")
    return {"interpretations": ideas, "assumptions": assumptions, "open_questions": questions}
