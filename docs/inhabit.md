# inhabit · DEV prototype

Use Python 3.11 or later. Each input line describes one turn. The caller owns the state. The command uses no database, network or background session.

## Enter and move

Run from the checkout. This example creates a two-place map, enters as a guide and moves to the neighbouring place.

```sh
python3 - <<'PY'
import json, subprocess, sys

def run(command, record):
    result = subprocess.run([sys.executable, "anthro", *command.split()],
                            input=json.dumps(record) + "\n", text=True,
                            stdout=subprocess.PIPE, check=True)
    return json.loads(result.stdout)

state = run("create build", {"brief": "Harbour", "constraints": {"count": 2}})
for op, action in [("embody", {"role": "guide"}), ("interact", {"move": "p2"})]:
    turn = run("inhabit " + op, {"world_state": state, "participant": "A", "action": action})
    state = turn["next_state"]
    print(turn["events"][0])
PY
```

The final state has turn 2 and participant A at p2. Pass the entire [create](create.md) build or generate result as the initial world_state. For each subsequent action use the previous next_state. Each record is independent, so sending the same input twice replays the same turn.

| Operation | Action object | Effect |
| --- | --- | --- |
| embody | `{"role":"guide"}` | Add a new participant at the starting point. |
| interact | `{"move":"p2"}` | Move along one undirected link. |
| experience | `{}` or omitted | Report the current place, exits and optional event prompt. |
| adapt | `{"role":"keeper"}` | Change the participant's role and report the previous one. |
| roleplay | `{"say":"Welcome"}` | Emit the supplied dialogue as plain text. |

Participant IDs, roles and dialogue must be nonblank strings. Roles are labels with no permissions or abilities. The caller keeps any event history. The state contains the world specification, a nonnegative integer turn and a participant map keyed by ID. Each participant has a place and role. World metadata must not contain fractional numbers.

To follow an [explore](explore.md) path, skip the starting ID and issue one interact turn per remaining ID. An invalid turn exits with code 3 and emits no replacement state for that record. Keep the last successful state. See the [stream contract](cli.md).

Run `python3 tests/inhabit.py` for the two-participant scenario or `python3 tests/taxonomy.py` for all tests.
