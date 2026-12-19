"""Apply one explicit action and return a replayable world state."""
import json

from tools.world import graph, label


def inhabit(operation, obj):
    state = obj.get("world_state")
    who = obj.get("participant")
    action = obj.get("action", {})
    if not isinstance(state, dict) or state.keys() - {"world_specification", "participants", "turn"}:
        raise ValueError("invalid state")
    world = state.get("world_specification")
    nodes, edges = graph(world)
    # Only carry metadata that can round-trip through the integer/string stream.
    try:
        json.dumps(world, allow_nan=False)
    except TypeError as exc:
        raise ValueError("unsupported world metadata") from exc
    turn = state.get("turn", 0)
    people = state.get("participants", {})
    if type(turn) is not int or turn < 0 or not isinstance(people, dict) or not label(who):
        raise ValueError("invalid turn or participant")
    for key, actor in people.items():
        if not label(key) or not isinstance(actor, dict) or set(actor) != {"place", "role"}:
            raise ValueError("invalid participant state")
        if not label(actor["role"]) or not label(actor["place"]) or actor["place"] not in nodes:
            raise ValueError("invalid role or place")

    fields = {"embody": {"role"}, "interact": {"move"}, "experience": set(),
              "adapt": {"role"}, "roleplay": {"say"}}
    if not isinstance(action, dict) or action.keys() != fields[operation]:
        raise ValueError("invalid action fields")
    if not all(label(v) for v in action.values()):
        raise ValueError("expected nonblank action text")
    if (who in people) == (operation == "embody"):
        raise ValueError("duplicate entry or unknown participant")

    event = {"operation": operation, "participant": who}
    if operation == "embody":
        start = world.get("starting_point")
        if not label(start) or start not in nodes:
            raise ValueError("invalid starting point")
        actor = {"place": start, "role": action["role"]}
    else:
        actor = people[who].copy()
        here = actor["place"]
        if operation == "interact":
            if action["move"] not in edges[here]:
                raise ValueError("destination is not adjacent")
            event["from"] = here
            actor["place"] = action["move"]
        elif operation == "experience":
            event.update(name=nodes[here].get("name", here), exits=edges[here],
                         prompt=nodes[here].get("event"))
        elif operation == "adapt":
            event["previous_role"] = actor["role"]
            actor["role"] = action["role"]
        elif operation == "roleplay":
            event["speech"] = action["say"]
    event.update(actor)
    updated = {"world_specification": world, "turn": turn + 1,
               "participants": {**people, who: actor}}
    return {"next_state": updated, "events": [event]}
