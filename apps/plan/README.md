# EXPRESS-004 · Plan

Run `python3 demos/serve.py` and choose Plan → Open Plan workspace.
The quick expedition demo remains available. The workspace calls the same
Python engine through the loopback runner. Edits stay in memory. Download
JSON for the current input, operation, schedule and conflicts before leaving.
There is no import or automatic save. No task is executed or calendar changed.

## Example

Allocate Pack (15 minutes) and Map (10) to Ada and Sol, then Walk (10)
after both. Starting at zero gives a finish at minute 25. Switch to Schedule
to see a single worker finish at minute 35, five minutes past the deadline.

## Contract

Express owns the following CLI pairs. Supply 1–256 uniquely named tasks with
positive integer minutes and optional after lists referencing task names.
The editor trims names and reserves commas for separating names. Resources
must be unique. Time is in integer minutes from a common origin. The optional
deadline cannot precede the start. The local runner limits requests to 32 KiB.

| Operation | Schedule output | Boundary |
|---|---|---|
| plan intend | Names and total effort | No elapsed-time prediction |
| plan prepare | Initially ready tasks and resources | No launch |
| plan sequence | Dependency order with lexical ties within each ready group | No value ranking |
| plan schedule | Intervals on the first resource | No calendar writes |
| plan allocate | Intervals using earliest available resources | No guarantee of optimality |

All operations report dependency cycles including downstream tasks blocked
by them. Timed operations report lateness for scheduled tasks. A partial
schedule excludes blocked tasks. Editing invalidates the preview and export.
Removing tasks is reversible. References to removed or renamed tasks must be
updated explicitly. Execution and durable storage remain with Act.

## Register and acceptance

All five Express applications remain M2. Plan adds an editor. Learn is next.
The shared runner route conflict from DEV was resolved in the Speak and
Recall drafts. Keep the runner and stylesheet aligned across these PRs.
Run python3 demos/browser_test.py with Playwright Chromium for keyboard,
touch emulation, cycle and deadline warnings, edit recovery and downloads.
Physical touch and screen reader verification remain outstanding.
