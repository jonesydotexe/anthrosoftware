"""Draft a timed itinerary for a synthetic map through five CLI domains."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(command, record):
    child = subprocess.run([sys.executable, "-I", "-B", str(ROOT / "anthro"), *command.split()],
                           input=json.dumps(record).encode() + b"\n", stdout=subprocess.PIPE,
                           check=True, timeout=30)
    return json.loads(child.stdout)


def itinerary(budget):
    world = run("create build", {"brief": "Island field trip",
                                "constraints": {"names": ["Quay", "Garden", "Tower"]}})
    route = run("explore navigate", dict(world, target="p3"))["paths"][0]
    labels = {p["id"]: p["name"] for p in world["world_specification"]["places"]}
    tasks = {}
    for a, b in zip(route, route[1:]):
        tasks[b] = {"minutes": 10, "after": [a] if a in tasks else []}
    schedule = run("plan schedule", {"tasks": tasks, "constraints": {"deadline": budget}})
    minutes = schedule["schedule"][-1]["end"]
    assessment = run("assess evaluate", {"observations": [minutes], "criteria": {"max": budget}})
    status = assessment["findings"]["status"]
    if status not in ("pass", "fail"):
        raise ValueError("incomplete duration evidence")
    inference = run("infer conclude", {"premises": [status], "inference_rules": {
        "if_all": {"within_budget": ["pass"]}, "goal": "within_budget"}})
    fits = inference["conclusions"]["established"]
    if fits != (not schedule["conflicts"]):
        raise ValueError("deadline checks disagree")
    lines = [f"Budget {budget} min. Required {minutes} min.", "",
             "Start at " + labels[route[0]] + "."]
    for task in schedule["schedule"]:
        lines.append(f"- Minute {task['end']} · Reach {labels[task['task']]}")
    lines.extend(["", "Fits the budget." if fits else f"Allow {minutes-budget} more minutes."])
    return run("work produce", {"document": "\n".join(lines),
                                "instructions": {"title": "Island field trip"}})["revised_document"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--minutes", type=int, default=20, help="available minutes (0–1440)")
    args = parser.parse_args()
    if not 0 <= args.minutes <= 1440:
        parser.error("minutes must be between 0 and 1440")
    sys.stdout.buffer.write(itinerary(args.minutes).encode("utf-8"))
