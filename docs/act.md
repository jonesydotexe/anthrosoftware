# ACT-001 · Desk audit and development register

Baseline [dev 7ed38bc](https://github.com/jonesydotexe/anthrosoftware/tree/7ed38bc6c3f8bfb45b41957fa05fddf738c07a7c).
Green #a8ce91. The [taxonomy](../core/taxonomy.json) remains provisional.
These ratings measure usable CLI outcomes. M2 includes deterministic calculations
and explicit state transitions on real input. A demonstration of a host facility
alone would only qualify for M1. No M3 or browser certification is claimed.

| Owner | CLI | Evidence and limit | Browser in reviewed surfaces |
|---|---|---|---|
| Launch | M2 | Registered session transitions, caller carries state. No actual app activation. | Listing only |
| Command | M2 | Executes three approved tools. Queue actions model state only. | Listing only |
| Work | M2 | Text and integer transformations with diagnostics. No editing history. | Listing only |
| Arrange | M2 | Bounded rectangle calculations. No compositor. | Listing only |
| Store | M2 | Text collections with overwrite and delete guards. No durable write or restore command. | Listing only |

[Root viewer](../app.js) lists operations. Mytho offers a static portfolio.
[Dashboard](../dashboard/index.html) owns demo workstation navigation, activity,
budget and theme. Its workstation state is separate from Launch sessions.
No Act handler binding was found there. Keep navigation and presentation in
the dashboard. Act supplies explicit requests and results. The Linux desktop
owns actual processes, focus, geometry and files. Infrastructure owns any
shared adapters, consent interface, cloud transport and registry. No shell,
remote execution, desktop access or implicit persistence is granted here.
Open proposals #45 and #46 are not assumed available. Retain the publication
allowlist from #39 and release gates from #37.

## Behaviour contracts

Use the existing literal CLI pair in column one as the stable reference for
this audit. The first token is the sole application owner under Act. No new
registry keys are assigned. All rows inherit [stream framing](cli.md), the
owner contract below and its exclusions. Rejected preconditions return status
3 without output for that record. [Portfolio](../tests/portfolio.py) pairs each
successful example with an invalid variant in invalid_act.

**Launch** reads application_id from the registry and lifecycle_action (prior
session map, default empty). Only registered IDs and open/paused/active states
are allowed with at most one active. Returns session_id and session_state.
Activation pauses the previous active session. No process or queue control.

| CLI pair | Additional input or precondition | Result |
|---|---|---|
| launch open | absent | register open without activation |
| launch start | absent or open | activate |
| launch resume | paused | reactivate |
| launch switch | another active and target open or paused | transfer activation |
| launch close | present | remove only target |

**Command** takes tool_id, operation and arguments. Only Work, Assess and
Compare operations in [TOOLS](../tools/command.py) are permitted. They own
all transformations. Returns result and exit_status 0 on success. No shell,
persistent queue, session lifecycle or Store delegation.

| CLI pair | Arguments | Result |
|---|---|---|
| command execute | one valid target record | delegated result |
| command direct | empty object | route and allowed fields without execution |
| command control | boolean paused | queue label paused or ready |
| command automate | up to 100 valid records for same target | ordered independent results |
| command stop | pending list | empty pending list and cancelled count |

**Work** takes text document and instructions. Returns revised_document and
diagnostics (character and word counts). No storage, creative world generation
or arbitrary expression evaluation.

| CLI pair | Instructions and precondition | Result |
|---|---|---|
| work write | nonblank append | concatenate |
| work edit | nonblank find and string replace | replace all literal matches |
| work calculate | operator sum/min/max and at least one whitespace-separated integer within ±10^12 | decimal text |
| work process | mode sort/unique/trim | sorted, first-occurrence or stripped lines joined by LF |
| work produce | nonblank single-line title | Markdown heading and body |

**Arrange** takes bounds [w,h], 1–256 named surfaces [x,y,w,h] with positive
sizes and layout_rules. Integer geometry only. Returns positions and sizes
by ID, all positive-area and inside bounds. No resource scheduling, actual
window movement or general collision avoidance.

| CLI pair | Rules | Result |
|---|---|---|
| arrange move | offset pair | translate each rectangle |
| arrange resize | positive size pair | keep origins and set dimensions |
| arrange align | edge left/right/top/bottom | position flush to edge |
| arrange group | optional origin and nonnegative integer gap | horizontal row in sorted ID order |
| arrange tile | optional columns from 1 to count | grid in sorted ID order with integer subdivisions |

**Store** takes a caller-supplied collection of items and archive text maps,
nonblank object_id and storage_request. All except save require a live item.
Returns receipt (operation and id) and object_state with both maps. No disk
authority, search, automatic backup or access control beyond the supplied data.

| CLI pair | Request and precondition | Result |
|---|---|---|
| store save | string value, replace=true for existing live ID | set live text |
| store load | empty | add value to receipt, preserve state |
| store copy | to unused live ID | duplicate live text |
| store archive | empty, no same archived ID | transfer live text to archive |
| store delete | confirm exactly matches ID | remove live item only |

## First implementation · Store composition

All five have a functional CLI core. Store comes first because a mistaken
handoff between requests can lose state. The [example](../examples/store_batch.py)
chains existing Store functions on successive states. Command automate operates
on independent inputs and cannot dispatch Store. This example adds no operation.
Python 3.11+, standard library only, from a checkout. No installation required.

```sh
printf '%s\n' '{"collection":{},"steps":[{"operation":"save","object_id":"a","storage_request":{"value":"draft"}},{"operation":"copy","object_id":"a","storage_request":{"to":"backup"}},{"operation":"delete","object_id":"a","storage_request":{"confirm":"a"}}]}' |
  python3 examples/store_batch.py
python3 tests/store_batch.py
python3 tests/portfolio.py --replay
```

One independent JSON line contains 1–100 steps. Output contains receipts and
final object_state. Use that state as the next collection. A failed step
suppresses the entire line's result. Earlier successful lines remain emitted.
Keep the original input for recovery and write to a different destination.
Output includes plaintext data, including any loads before deletion. No
crash-safe file writes or secure erasure. Large collections are copied each step.

## Roadmap and handovers for review

1. ACT-002 · Launch. Preview registered lifecycle changes, show active and paused
   states and undo in memory. Test invalid transitions, keyboard use and narrow screens.
2. ACT-003 · Store. Preview before/after and restore a prior validated snapshot
   with consent. Test malformed imports and interrupted saves before persistence.
3. ACT-004 · Work. Preview edits, undo and export without changing source text.
4. ACT-005 · Arrange. Render bounded layouts and test overflow and keyboard controls.
5. ACT-006 · Command. Preview routes and results. Keep execution explicit, test
   denied targets and disclose simulated queue controls.

Requests below are pending, with no acknowledgement implied.

- Operations, review exact-ID Store load versus Recall retrieve (missing ID
  rejects versus empty references), and Launch switch versus resume/start
  (overlapping activation paths). Decide whether shared outcomes are intended.
  Confirm Command stop cancels a supplied queue only while Launch close removes
  a session. Preserve current behaviour pending review.
- Infrastructure, map CLI pairs to stable registry IDs and validate contracts.
  Review shared stream parsing and snapshot ownership before reuse. Define
  how dashboard routes, session events and host adapters negotiate capabilities.
- Security, review plaintext receipts, resource limits, consent and recovery
  before durable storage or privileged dispatch.
- ROSE, review ambiguous routing for load/retrieve and start/resume/switch
  without changing canonical tokens. CELS retains ownership of learning content.
