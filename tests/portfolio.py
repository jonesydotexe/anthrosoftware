"""Run one independent expected-result assertion per remaining operation.

The same cases supply runnable JSON examples via --examples.
"""
import hashlib
import io
import json
from pathlib import Path
import runpy
import sys

root = Path(__file__).resolve().parents[1]
launcher = runpy.run_path(str(root / "anthro"))
commands = launcher["COMMANDS"]
check = launcher["check"]
registry = json.loads((root / "core/taxonomy.json").read_text("utf8"))
apps = {a["name"]: a for d in registry["domains"] for a in d["categories"]}
assert commands.keys() == apps.keys()
examples = {}


def call(command, row, code=0):
    name, op = command.split()
    out, err = io.BytesIO(), io.StringIO()
    data = json.dumps(row, allow_nan=False).encode() + b"\n"
    status = check(["inputs", name, op], io.BytesIO(data), out, err, commands[name])
    assert status == code, (command, err.getvalue(), row)
    assert bool(err.getvalue()) == bool(code)
    if code:
        assert not out.getvalue()
        return
    assert out.getvalue().count(b"\n") == 1
    examples.setdefault(command, row)
    return json.loads(out.getvalue())


sim = {"model": {"initial": 3, "delta": 2}, "parameters": {"steps": 2}}
assert call("simulate model", sim)["outcome_summary"]["delta"] == 2
assert call("simulate predict", sim)["state_history"][0]["values"] == [3, 5, 7]
vary = dict(sim, parameters={"steps": 1, "deltas": [-1, 1]})
assert [x["finals"] for x in call("simulate vary", vary)["outcome_summary"]] == [[2], [4]]
repeated = dict(sim, seed=4, parameters={"runs": 2, "noise": 3})
trials = call("simulate repeat", repeated)
assert trials == call("simulate repeat", repeated) and len(trials["state_history"]) == 2
assert len(call("simulate experiment", vary)["state_history"]) == 6

world = commands["create"]("build", {"brief": "Port", "constraints": {"names": ["Sea", "Hill"]}})
scene = {"scene": dict(world, path=["p1", "p2"])}
assert call("portray describe", scene)["representation"][0] == "Sea connects to Hill"
assert call("portray draw", scene)["representation"]["lines"] == [[[80, 40], [240, 40]]]
assert call("portray animate", scene)["representation"][1]["time_ms"] == 500
assert call("portray depict", scene)["representation"][1]["exits"] == ["p1"]
assert call("portray narrate", scene)["representation"] == "At Sea: you arrive. At Hill: you arrive."

state = {}
for action, app, expected in [
    ("open", "work", {"work": "open"}),
    ("start", "work", {"work": "active"}),
    ("open", "plan", {"work": "active", "plan": "open"}),
    ("switch", "plan", {"work": "paused", "plan": "active"}),
    ("resume", "work", {"work": "active", "plan": "paused"}),
    ("close", "work", {"plan": "paused"}),
]:
    row = {"application_id": app, "lifecycle_action": state}
    state = call("launch " + action, row)["session_state"]
    assert state == expected

calc = {"document": "2 3", "instructions": {"operator": "sum"}}
cmd = {"tool_id": "work", "operation": "calculate"}
assert call("command execute", dict(cmd, arguments=calc))["result"]["revised_document"] == "5"
assert call("command direct", cmd)["result"]["route"] == ["work", "calculate"]
assert call("command control", dict(cmd, arguments={"paused": True}))["result"]["queue"] == "paused"
assert len(call("command automate", dict(cmd, arguments=[calc, calc]))["result"]) == 2
assert call("command stop", dict(cmd, arguments=[calc]))["result"]["cancelled"] == 1

for action, doc, params, expected in [
    ("write", "a", {"append": "b"}, "ab"),
    ("edit", "abc", {"find": "b", "replace": ""}, "ac"),
    ("calculate", "2 3", {"operator": "sum"}, "5"),
    ("process", "z\na", {"mode": "sort"}, "a\nz"),
    ("produce", "a", {"title": "Note"}, "# Note\n\na\n"),
]:
    assert call("work " + action, {"document": doc, "instructions": params})["revised_document"] == expected

canvas = {"surfaces": {"a": [1, 1, 2, 2], "b": [3, 0, 1, 1]}, "bounds": [8, 6]}
for action, rules, field, key, expected in [
    ("move", {"offset": [1, 1]}, "positions", "a", [2, 2]),
    ("resize", {"size": [4, 3]}, "sizes", "a", [4, 3]),
    ("align", {"edge": "right"}, "positions", "b", [7, 0]),
    ("group", {"gap": 2}, "positions", "b", [4, 0]),
    ("tile", {}, "sizes", "b", [4, 6]),
]:
    assert call("arrange " + action, dict(canvas, layout_rules=rules))[field][key] == expected

collection = {}
for action, request in [("save", {"value": "hello"}), ("load", {}), ("copy", {"to": "b"}),
                        ("archive", {}), ("delete", {"confirm": "b"})]:
    row = {"collection": collection, "storage_request": request,
           "object_id": "b" if action == "delete" else "a"}
    result = call("store " + action, row)
    collection = result["object_state"]
    if action == "load":
        assert result["receipt"]["value"] == "hello"
    if action == "copy":
        assert collection["items"] == {"a": "hello", "b": "hello"}
assert collection == {"items": {}, "archive": {"a": "hello"}}

term = {"term": "Cell", "context": {"scope": "sheet", "class": "unit",
        "meaning": "one grid position", "contrast": "a range spans positions"}, "examples": ["A1"]}
assert call("define name", term)["definition"]["key"] == "sheet/cell"
assert call("define classify", term)["classification"]["class"] == "unit"
assert call("define specify", term)["definition"]["examples"] == ["A1"]
assert "one grid position" in call("define explain", term)["definition"]
assert "range" in call("define clarify", term)["definition"]["distinction"]

graph = {"entities": {"a": ["x"], "b": ["x", "y"], "c": ["y"]},
         "relationship_rules": {"start": "a", "end": "c"}}
assert call("relate associate", graph)["relationships"][0]["shared"] == ["x"]
assert call("relate map", graph)["relationships"]["b"] == ["a", "c"]
assert call("relate correlate", graph)["relationships"][0]["jaccard"] == 0.5
assert call("relate trace", graph)["relationships"] == ["a", "b", "c"]
assert call("relate contextualise", graph)["relationships"] == {"b": ["y"]}

claim = {"claim": "blue", "evidence": {"a": "blue", "b": "sky blue"}}
assert call("verify inspect", claim)["verdict"]["mentions"] == 2
assert call("verify validate", dict(claim, criteria={"required": ["z"]}))["evidence_gaps"] == ["z"]
assert call("verify prove", claim)["citations"] == ["a"]
assert call("verify cite", claim)["citations"] == ["a", "b"]
digest = hashlib.sha256(b"blue").hexdigest()
assert call("verify authenticate", dict(claim, criteria={"sha256": digest}))["verdict"] == "digest_match"

tables = {"datasets": [[{"id": "1", "a": "old"}], [{"id": "1", "a": "new"}, {"id": "2"}]],
          "field_mapping": {"left": "id", "right": "id"}}
assert call("connect link", tables)["combined_records"] == ["1"]
assert len(call("connect join", tables)["combined_records"]) == 1
assert call("connect integrate", tables)["combined_records"][1]["left"] is None
merged = call("connect merge", tables)
assert merged["combined_records"][0]["a"] == "old" and merged["conflicts"][0]["right"] == "new"
assert call("connect synthesise", tables)["combined_records"]["right_only"] == 1

rules = {"premises": ["a"], "inference_rules": {"if_all": {"b": ["a"], "c": ["b"]}, "goal": "c"}}
samples = {"premises": ["a"], "inference_rules": {"samples": [["a", "b", "c"], ["a", "b", "c"], ["a", "b"]]}}
assert call("infer deduce", rules)["conclusions"] == ["b"]
assert call("infer induce", samples)["conclusions"] == ["b", "c"]
assert call("infer generalise", samples)["conclusions"] == ["b"]
assert call("infer derive", rules)["conclusions"] == ["b", "c"]
assert call("infer conclude", rules)["conclusions"]["established"]

notes = {"collection": {"a2": "blue sky", "a1": "blue"}, "cue": "BLUE"}
assert call("recall remember", notes)["references"] == ["a1", "a2"]
assert call("recall recognise", notes)["references"] == ["a1"]
assert call("recall retrieve", dict(notes, cue="a2"))["matches"] == ["blue sky"]
assert call("recall reconstruct", dict(notes, cue="a"))["matches"] == ["blue blue sky"]
assert call("recall recount", dict(notes, cue="a"))["matches"][0] == "a1: blue"

draft = {"intent": "Ready", "audience": "Team", "context": ["Check the schedule."]}
for op, expected in [("say", "Ready Check"), ("ask", "Ready?"), ("answer", "Ready\nCheck"),
                     ("tell", "1. Check"), ("discuss", "What would you change?")]:
    assert expected in call("speak " + op, draft)["message"]

plan = {"tasks": {"a": {"minutes": 3}, "b": {"minutes": 2}, "c": {"minutes": 1, "after": ["a"]}},
        "resources": ["X", "Y"], "constraints": {"deadline": 4}}
assert call("plan intend", plan)["schedule"]["minutes"] == 6
assert call("plan prepare", plan)["schedule"]["ready"] == ["a", "b"]
assert call("plan sequence", plan)["schedule"] == ["a", "b", "c"]
assert call("plan schedule", plan)["conflicts"][-1]["late_by"] == 2
assert call("plan allocate", plan)["schedule"][-1]["end"] == 4
assert call("plan sequence", {"tasks": {"a": {"minutes": 1, "after": ["a"]}}})["conflicts"]

lesson = {"criteria": {"prompt": "2+2?", "answer": "4"}}
attempt = dict(lesson, attempt={"date": "2026-12-16", "response": "4"})
assert call("learn read", lesson)["feedback"] == {"prompt": "2+2?"}
assert call("learn study", lesson)["feedback"]["answer"] == "4"
assert call("learn practise", attempt)["feedback"]["correct"]
assert call("learn apply", attempt)["next_review"]["due"] == "2026-12-17"
history = {"streak": 2, "due": "2026-12-16"}
master = call("learn master", dict(attempt, review_history=history))
assert master["feedback"]["review_milestone"] and master["next_review"]["due"] == "2026-12-23"
wrong = dict(lesson, attempt={"date": "2026-12-16", "response": "5"}, review_history=history)
assert call("learn apply", wrong)["next_review"] == {"due": "2026-12-17", "streak": 0}

notes = {"question": "Why is the port busy?", "context": {"assumptions": ["traffic rose"],
         "alternatives": ["market", "tide"], "evidence": ["market day"], "terms": {"port": "harbour"}}}
assert len(call("think reason", notes)["open_questions"]) == 1
assert call("think consider", notes)["interpretations"] == ["market", "tide"]
assert "traffic rose" in call("think question", notes)["open_questions"][0]
assert call("think interpret", notes)["interpretations"] == ["port: harbour"]
assert call("think understand", notes)["interpretations"][0]["evidence"] == ["market day"]

for cmd, invalid in [
    ("command execute", dict(cmd, tool_id="shell")),
    ("launch open", {"application_id": "missing"}),
    ("store delete", {"collection": {"items": {"id": "a"}}, "object_id": "id"}),
    ("arrange move", dict(canvas, layout_rules={"offset": [-8, 0]})),
    ("simulate repeat", dict(sim, parameters={"runs": 1000})),
    ("connect link", dict(tables, datasets=[[{"id": "x"}, {"id": "x"}], []])),
]:
    call(cmd, invalid, 3)

# Existing applications have separate detailed subprocess suites.
# Supply one valid invocation per operation for a complete replayable catalogue.
for name, record in {
    "assess": {"observations": [3, 5], "criteria": {"max": 4}},
    "compare": {"records": [[{"id": 1}], [{"id": 2}]], "match_key": "id"},
    "decide": {"options": ["A"], "rationale": "available"},
    "review": {"decision": {"status": "selected", "option": "A", "rationale": "available"},
               "outcome": {"option": "A", "goal_met": True}},
    "create": {"brief": "Harbour"},
}.items():
    for op in apps[name]["operations"]:
        call(name + " " + op, record)

for op in apps["weigh"]["operations"]:
    record = {"weights": {"fit": 1}}
    if op not in ("balance", "prioritise"):
        record["option_scores"] = {"A": {"fit": 3}, "B": {"fit": 2}}
    call("weigh " + op, record)
for op in apps["explore"]["operations"]:
    opts = {"navigate": {"target": "p2"}, "search": {"query": "Sea"}}
    call("explore " + op, dict(world, **opts.get(op, {})))
current = world
for op, action in [("embody", {"role": "guide"}), ("interact", {"move": "p2"}),
                   ("experience", {}), ("adapt", {"role": "host"}), ("roleplay", {"say": "Hi"})]:
    current = call("inhabit " + op, {"participant": "A", "world_state": current,
                                    "action": action})["next_state"]

# JUDGE-007. Exercise the real stream boundary without changing demo fixtures.
domains = registry["domains"]
assert len(domains) == 5 and all(len(d["categories"]) == 5 for d in domains)
names = [op for d in domains for a in d["categories"] for op in a["operations"]]
assert all(len(a["operations"]) == 5 for a in apps.values())
assert len(names) == len(set(names)) == 125
judge = next(d for d in domains if d["name"] == "judge")
owned = {a["name"] + " " + op for a in judge["categories"] for op in a["operations"]}
contracts = {}


def contract(owner, outcomes, invalid):
    for verb, expected_result in outcomes.items():
        command = owner + " " + verb
        assert command in owned and command not in contracts
        contracts[command] = expected_result
        assert call(command, examples[command]) == expected_result, command
        call(command, dict(examples[command], **invalid), 3)


contract("assess", {op: {"findings": result, "evidence_gaps": []} for op, result in {
    "observe": {"total": 2, "available": 2}, "identify": {"outside": [1]},
    "measure": {"min": "3", "max": "5"}, "estimate": {"mean": "4"},
    "evaluate": {"status": "fail"}}.items()}, {"criteria": {"min": 5, "max": 4}})
contract("weigh", {
    "value": {"contributions": {"A": {"fit": "3"}, "B": {"fit": "2"}}},
    "balance": {"contributions": {"fit": "1"}}, "prioritise": {"ranking": ["fit"]},
    "rank": {"ranking": ["A", "B"]}, "score": {"contributions": {"A": "3", "B": "2"}},
}, {"weights": {"fit": 0}})
contract("compare", {
    "match": {"matches": []}, "test": {"matches": False},
    "contrast": {"differences": {"added": [2], "removed": [1], "changed": []}},
    "distinguish": {"differences": []}, "eliminate": {"differences": [1]},
}, {"records": [[{"id": 1}, {"id": 1}], []]})
contract("decide", {op: {"decision": {"status": status, "rationale": "available",
                                      "option": None if op == "defer" else "A"},
                         "unresolved_conditions": {}} for op, status in {
    "select": "selected", "accept": "accepted", "reject": "rejected",
    "commit": "committed", "defer": "deferred"}.items()}, {"rationale": " "})
contract("review", {
    "check": {"discrepancies": []},
    **{op: {"discrepancies": [], "recommendations": advice} for op, advice in {
        "reflect": {"rationale": "available", "observed": {"option": "A", "goal_met": True}},
        "revise": {"actions": []}, "confirm": {"confirmed": True},
        "reconsider": {"next": "retain"}}.items()},
}, {"outcome": {"goal_met": 1}})
assert contracts.keys() == owned

# Shared identifiers alone do not imply identical responsibility.
snapshots = [[{"id": "B", "v": "old"}, {"id": "A"}],
             [{"id": "A"}, {"id": "B", "v": "new"}]]
assert call("compare match", {"records": snapshots, "match_key": "id"}) == {"matches": ["B", "A"]}
assert call("connect link", {"datasets": snapshots, "field_mapping": {"left": "id", "right": "id"}}) == {
    "combined_records": ["A", "B"],
    "conflicts": [{"id": "B", "field": "v", "left": "old", "right": "new"}]}

expected = {f"{name} {op}" for name, app in apps.items() for op in app["operations"]}
assert examples.keys() == expected, examples.keys() ^ expected
if __name__ == "__main__" and sys.argv[1:] == ["--replay"]:
    import subprocess
    for command, record in examples.items():
        p = subprocess.run([sys.executable, "-B", str(root / "anthro"), *command.split()],
                           input=json.dumps(record).encode() + b"\n", capture_output=True,
                           cwd=root / "tests", timeout=15)
        assert p.returncode == 0 and not p.stderr, (command, p.stderr)
        assert json.loads(p.stdout) == call(command, record), command
    print(f"Replayed {len(examples)} commands through the launcher")
elif __name__ == "__main__" and sys.argv[1:] == ["--examples"]:
    for command, record in examples.items():
        print(json.dumps({"command": command, "input": record}))
else:
    print(f"Portfolio passed {len(expected)} operation examples and boundary checks")
