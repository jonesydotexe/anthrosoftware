"""Undirected relationships from shared tags or explicit links."""
from collections import deque
from itertools import combinations
from tools.fields import mapping, require, strings, text


def relate(op, obj):
    entities = mapping(obj.get("entities"))
    require(1 <= len(entities) <= 128)
    tags = {text(k): set(strings(v)) for k, v in entities.items()}
    rules = mapping(obj.get("relationship_rules", {}), ["links", "start", "end"])
    edges = {k: set() for k in tags}
    pairs = []
    for a, b in combinations(sorted(tags), 2):
        common = tags[a] & tags[b]
        if common:
            edges[a].add(b)
            edges[b].add(a)
            pairs.append((a, b, common))
    links = rules.get("links", [])
    require(isinstance(links, list))
    for link in links:
        require(len(strings(link)) == 2)
        a, b = link
        require(a in tags and b in tags and a != b)
        edges[a].add(b)
        edges[b].add(a)
    if op == "associate":
        result = [{"pair": [a, b], "shared": sorted(t)} for a, b, t in pairs]
    elif op == "map":
        result = {k: sorted(v) for k, v in edges.items()}
    elif op == "correlate":
        result = [{"pair": [a, b], "jaccard": len(t)/len(tags[a] | tags[b])}
                  for a, b, t in pairs]
    else:
        start = text(rules.get("start"))
        require(start in tags)
        if op == "contextualise":
            result = {k: sorted(tags[k] - tags[start]) for k in sorted(edges[start])}
        else:
            end = text(rules.get("end"))
            require(end in tags)
            paths, queue = {start: [start]}, deque([start])
            while queue:
                a = queue.popleft()
                for b in sorted(edges[a]):
                    if b not in paths:
                        paths[b] = paths[a] + [b]
                        queue.append(b)
            result = paths.get(end, [])
    return {"relationships": result}
