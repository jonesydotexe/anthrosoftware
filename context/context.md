# Context control experiment

DEV only. Read [policy](policy.json) and [task catalog](tasks.json); run
`python3 -B context/control.py Print` for current state, and
`python3 -B context/control.py Next` to execute one ready authorised task.
Read the [specification](specification.md) for command semantics and
[roadmap](roadmap.md) for remaining gates.

| Concern | Canonical location |
| --- | --- |
| Permissions and workflow scope | policy.json |
| Ordered tasks and declared inputs/outputs | tasks.json |
| Current run / checkpoints | run/state.json |
| Architecture | ../core/taxonomy.json |
| Research reference and audit | audit.md |
| Decision history | decisions.md |
| Validation and results | tests/test_control.py, results.md |

Read only the task-selected inputs. No recursive loading of the repository.
The run is a single-writer local DEV trial, not an AI service or production scheduler.
