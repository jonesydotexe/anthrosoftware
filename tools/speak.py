"""Compose drafts from supplied material. No delivery mechanism."""
from tools.fields import strings, text


def speak(op, obj):
    topic = text(obj.get("intent"))
    audience = text(obj.get("audience"))
    points = strings(obj.get("context", []))
    if op == "say":
        body = " ".join([topic, *points])
    elif op == "ask":
        body = " ".join([*points, topic.rstrip(" ?") + "?"])
    elif op == "answer":
        body = topic + "\n" + (" ".join(points) or "No answer supplied.")
    elif op == "tell":
        body = "\n".join([topic] + [f"{i}. {p}" for i, p in enumerate(points, 1)])
    else:
        body = "\n".join([topic] + ["- " + p for p in points] + ["What would you change?"])
    return {"message": audience + ",\n" + body}
