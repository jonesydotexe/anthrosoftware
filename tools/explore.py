"""Traverse small undirected world maps without mutating them."""
from collections import deque
from hashlib import sha256


def label(value):
    return isinstance(value, str) and bool(value.strip())


def graph(world):
    if not isinstance(world, dict):
        raise ValueError("expected world")
    places, links = world.get("places"), world.get("links")
    if not isinstance(places, list) or not 1 <= len(places) <= 64 or not isinstance(links, list):
        raise ValueError("invalid map")
    nodes = {}
    for place in places:
        if not isinstance(place, dict) or not label(place.get("id")):
            raise ValueError("invalid place")
        key = place["id"]
        if key in nodes or not all(label(place.get(k, key)) for k in ("name", "event")):
            raise ValueError("duplicate ID or invalid description")
        nodes[key] = place
    edges = {k: set() for k in nodes}
    for pair in links:
        if not isinstance(pair, list) or len(pair) != 2 or not all(label(k) and k in nodes for k in pair):
            raise ValueError("invalid link")
        a, b = pair
        if a == b or b in edges[a]:
            raise ValueError("self or duplicate link")
        edges[a].add(b)
        edges[b].add(a)
    return nodes, {k: sorted(v) for k, v in edges.items()}


def explore(operation, obj):
    extra = {"navigate": {"target"}, "search": {"query"}, "wander": {"steps", "seed"}}
    if obj.keys() - {"world_specification", "starting_point"} - extra.get(operation, set()):
        raise ValueError("unexpected parameter")
    world = obj.get("world_specification")
    nodes, edges = graph(world)
    start = obj.get("starting_point", world.get("starting_point"))
    if not label(start) or start not in nodes:
        raise ValueError("unknown start")
    if operation == "wander":
        steps, seed = obj.get("steps", 5), obj.get("seed", world.get("seed", 0))
        if type(steps) is not int or not 0 <= steps <= 256 or type(seed) is not int:
            raise ValueError("invalid walk")
        walk = [start]
        for i in range(steps):
            choices = edges[walk[-1]]
            if not choices:
                break
            data = f"{seed}:{i}:{walk[-1]}".encode()
            walk.append(choices[int.from_bytes(sha256(data).digest(), "big") % len(choices)])
        return {"paths": [walk]}

    paths = {start: [start]}
    queue = deque([start])
    while queue:
        here = queue.popleft()
        for dest in edges[here]:
            if dest not in paths:
                paths[dest] = paths[here] + [dest]
                queue.append(dest)
    if operation == "discover":
        return {"reachable_places": list(paths)}
    if operation == "navigate":
        target = obj.get("target")
        if not label(target) or target not in nodes:
            raise ValueError("unknown target")
        return {"paths": [paths[target]] if target in paths else []}
    if operation == "search":
        query = obj.get("query")
        if not label(query):
            raise ValueError("missing query")
        hits = [k for k in paths if any(query.casefold() in nodes[k].get(field, "").casefold()
                                       for field in ("id", "name", "event"))]
        return {"reachable_places": hits, "paths": [paths[k] for k in hits]}
    if operation == "investigate":
        return {"reachable_places": [{"id": k, "distance": len(path) - 1,
                                      "neighbours": edges[k]} for k, path in paths.items()]}
    raise ValueError("unsupported operation")
