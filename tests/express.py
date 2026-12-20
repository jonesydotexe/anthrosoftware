"""Black-box contract witnesses for the 25 Express CLI pairs."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
taxonomy = json.loads((root / "core/taxonomy.json").read_text(encoding="utf8"))
domain = next(d for d in taxonomy["domains"] if d["name"] == "express")
owners = {op: c["name"] for c in domain["categories"] for op in c["operations"]}
checked = set()


def invoke(app, op, data, code=0):
    run = subprocess.run([sys.executable, "-I", "-B", str(root / "anthro"), app, op],
                         input=json.dumps(data) + "\n", text=True, capture_output=True,
                         timeout=10, cwd=root)
    assert run.returncode == code, (app, op, run.stderr)
    if code:
        assert run.stderr and not run.stdout
        return
    assert not run.stderr and len(run.stdout.splitlines()) == 1
    return json.loads(run.stdout)


def witness(app, op, data, expected, invalid, excluded):
    assert owners[op] == app and op not in checked
    checked.add(op)
    assert invoke(app, op, data) == expected, (app, op)
    invoke(app, op, {**data, **invalid}, 3)
    invoke(app, op, {**data, excluded: True}, 3)
    wrong_owner = "speak" if app == "think" else "think"
    invoke(wrong_owner, op, data, 2)


sources = {"a2": "blue sky", "a1": "blue", "b": "red"}
for op, cue, matches, refs in [
    ("remember", "BLUE", ["blue", "blue sky"], ["a1", "a2"]),
    ("recognise", "BLUE", ["blue"], ["a1"]),
    ("retrieve", "a2", ["blue sky"], ["a2"]),
    ("reconstruct", "a", ["blue blue sky"], ["a1", "a2"]),
    ("recount", "a", ["a1: blue", "a2: blue sky"], ["a1", "a2"]),
]:
    witness("recall", op, dict(collection=sources, cue=cue), dict(matches=matches, references=refs),
            {"cue": " "}, "write_back")

draft = dict(intent="Meet", audience="Team", context=["Friday", "Studio"])
for op, body in {
    "say": "Meet Friday Studio",
    "ask": "Friday Studio Meet?",
    "answer": "Meet\nFriday Studio",
    "tell": "Meet\n1. Friday\n2. Studio",
    "discuss": "Meet\n- Friday\n- Studio\nWhat would you change?",
}.items():
    witness("speak", op, draft, {"message": "Team,\n" + body}, {"audience": ""}, "send")

plan = dict(tasks={"b": {"minutes": 1}, "a": {"minutes": 2}}, resources=["X", "Y"],
            constraints={"deadline": 2})
first = dict(task="a", resource="X", start=0, end=2)
for op, schedule in {
    "intend": dict(tasks=["a", "b"], minutes=3),
    "prepare": dict(ready=["a", "b"], resources=["X", "Y"]),
    "sequence": ["a", "b"],
    "schedule": [first, dict(task="b", resource="X", start=2, end=3)],
    "allocate": [first, dict(task="b", resource="Y", start=0, end=1)],
}.items():
    conflicts = [dict(task="b", late_by=1)] if op == "schedule" else []
    witness("plan", op, plan, dict(schedule=schedule, conflicts=conflicts), {"tasks": {}}, "execute")

criteria = dict(prompt="Colour?", answer="blue", hint="Sky")
attempt = dict(date="2028-02-28", response="BLUE")
review = dict(streak=1, due="2028-02-29")
for op, expected in {
    "read": dict(feedback={"prompt": "Colour?"}),
    "study": dict(feedback=criteria),
    "practise": dict(feedback={"correct": True}),
    "apply": dict(feedback={"correct": True}, next_review=review),
    "master": dict(feedback={"correct": True, "review_milestone": False}, next_review=review),
}.items():
    data = dict(criteria=criteria)
    if op not in ("read", "study"):
        data["attempt"] = attempt
    witness("learn", op, data, expected, {"criteria": {"prompt": "Colour?"}}, "certify")

context = dict(alternatives=["B", "A"], assumptions=["open"], evidence=["B only"], terms={"ETA": "arrival"})
for op, ideas, questions in [
    ("reason", [dict(claim="B", mentions=["B only"]), dict(claim="A", mentions=[])],
     ["What evidence supports A?"]),
    ("consider", ["B", "A"], ["What other explanations fit?"]),
    ("question", [], ["How could we test whether open?"]),
    ("interpret", ["ETA: arrival"], []),
    ("understand", [dict(question="ETA?", options=["B", "A"], evidence=["B only"],
                         definitions={"ETA": "arrival"})], []),
]:
    witness("think", op, dict(question="ETA?", context=context),
            dict(interpretations=ideas, assumptions=["open"], open_questions=questions),
            {"question": ""}, "conclusions" if op == "reason" else "decision")

assert checked == set(owners) and len(checked) == 25

# Explicit handoffs use only selected fields. No implicit storage or dispatch.
fragment = invoke("recall", "retrieve", dict(collection=sources, cue="a2"))
message = invoke("speak", "answer", dict(intent="Colour?", audience="Team", context=fragment["matches"]))
assert message == {"message": "Team,\nColour?\nblue sky"}
questions = invoke("think", "question", dict(question="When?", context=context))
assert invoke("speak", "ask", dict(intent=questions["open_questions"][0], audience="Team")) == {
    "message": "Team,\nHow could we test whether open?"}
print("Express passed 25 exact results, 75 rejected cases and two explicit handoffs")
