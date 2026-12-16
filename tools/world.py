"""Shared validation for undirected world maps."""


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
