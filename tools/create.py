"""Deterministic world drafts and connected, undirected maps."""
from hashlib import sha256

SITES = ("Quay", "Archive", "Observatory", "Garden", "Forge", "Market", "Tower", "Ferry")
MODIFIERS = ("Glass", "Ember", "Silent", "Amber", "Tidal", "Copper", "Hidden", "Cloud")
EVENTS = ("a delayed message arrives", "a new route opens", "the lights flicker",
          "a traveller asks for directions", "an old map is uncovered")


def create(operation, obj):
    brief = obj.get("brief")
    limits = obj.get("constraints", {})
    if not isinstance(brief, str) or not brief.strip() or len(brief) > 512:
        raise ValueError("expected short brief")
    if not isinstance(limits, dict) or limits.keys() - {"count", "layout", "seed", "names"}:
        raise ValueError("invalid constraints")
    names = limits.get("names", [])
    if not isinstance(names, list) or not all(isinstance(n, str) and n.strip() == n
                                             and 0 < len(n) <= 80 for n in names):
        raise ValueError("invalid place names")
    count = limits.get("count", len(names) or 5)
    layout = limits.get("layout", "chain")
    seed = limits.get("seed", 0)
    if type(count) is not int or not 1 <= count <= 64 or type(seed) is not int:
        raise ValueError("invalid count or seed")
    if names and (len(set(names)) != count or len(names) != count):
        raise ValueError("expected one unique name per place")
    if layout not in ("chain", "ring", "star") or (layout == "ring" and count < 3):
        raise ValueError("invalid layout")

    def pick(tag, choices):
        data = f"{seed}:{tag}:{brief}".encode()
        return choices[int.from_bytes(sha256(data).digest(), "big") % len(choices)]

    world = {"version": 1, "stage": operation, "brief": brief, "seed": seed,
             "title": pick("title", MODIFIERS) + " " + pick("site", SITES),
             "premise": brief + " — " + pick("event", EVENTS) + "."}
    result = {"world_specification": world}
    if operation == "invent":
        return result
    ids = [f"p{i + 1}" for i in range(count)]
    world.update(layout=layout, starting_point=ids[0], places=[{"id": k} for k in ids])
    if operation == "design":
        return result
    for i, place in enumerate(world["places"]):
        key = place["id"]
        place["name"] = names[i] if names else (
            f"{pick(key, MODIFIERS)} {pick(key + '-site', SITES)} {i + 1}")
    if operation == "compose":
        return result
    world["links"] = [[ids[0 if layout == "star" else i - 1], ids[i]]
                      for i in range(1, count)]
    if layout == "ring":
        world["links"].append([ids[-1], ids[0]])
    if operation == "build":
        return result
    if operation != "generate":
        raise ValueError("unknown operation")
    for place in world["places"]:
        place["event"] = pick(place["id"] + "-event", EVENTS)
    return result
