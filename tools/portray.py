"""Produce text, drawing primitives or frame data from a map."""
from tools.world import graph
from tools.fields import mapping, require, text


def portray(op, obj):
    scene = mapping(obj.get("scene"))
    world = scene.get("world_specification", scene)
    nodes, edges = graph(world)
    mode = obj.get("presentation_mode", "names")
    require(mode in ("names", "ids"))
    labels = {k: v.get("name", k) if mode == "names" else k for k, v in nodes.items()}
    if op == "describe":
        result = [f"{labels[k]} connects to " + (", ".join(labels[n] for n in edges[k]) or "nothing")
                  for k in nodes]
    elif op == "draw":
        points = {k: [80 + i % 8 * 160, 40 + i // 8 * 80] for i, k in enumerate(nodes)}
        result = {"lines": [[points[a], points[b]] for a, b in world["links"]],
                  "labels": [{"at": points[k], "text": labels[k]} for k in nodes]}
    elif op == "depict":
        result = [{"id": k, "title": labels[k], "caption": v.get("event", ""),
                   "exits": edges[k]} for k, v in nodes.items()]
    else:
        route = scene.get("path", [world.get("starting_point")])
        require(isinstance(route, list) and 1 <= len(route) <= 257)
        require(all(text(k) in nodes for k in route))
        require(all(b in edges[a] for a, b in zip(route, route[1:])))
        if op == "animate":
            result = [{"time_ms": i * 500, "highlight": k, "title": labels[k]}
                      for i, k in enumerate(route)]
        else:
            result = " ".join(f"At {labels[k]}: {nodes[k].get('event', 'you arrive')}." for k in route)
    return {"representation": result}
