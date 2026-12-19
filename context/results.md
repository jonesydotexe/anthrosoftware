# DEV validation evidence

17 December 2026. Local Linux, Python 3.12.16, Node 24.24.0.
The pinned 170-file DEV snapshot was reconstructed from GitHub with matching
blob hashes and identical base tree 4b618c9aaa5002d0f02d0683338e807fd9bc0a4f.
The local test checkout used a reconstructed Git history, not the remote
commit identity. The added files were validated against that exact base content.

## Independent cold walk

Two separate agents with no inherited conversation performed the final-code
walk in the same disposable DEV checkout (local starting HEAD 99e4f01).
Neither was told the task ID. The first resolved 01-inventory from Print,
executed exactly one Next and left the validated checkpoint. The second started
from AGENTS.md, discovered 02-check pending, executed exactly one Next and
validated both outputs. Both identified the branch, scope, taxonomy and private
CommonWorks registry via documented entry points. Both ran Audit before and
after each task. Second Print returned next:null. Only run artifacts changed.

The exact validated final run artifacts are preserved in run/. The inventory
records 5 domains, 25 applications, 125 operations and the directed dependency
order. The sole declared required application edges are command -> assess,
compare and work. Inventory SHA-256:
641f46d1959f8202e94ba46191fe3925c7ec992d6c9ff67f3d02a1805b31fa76.
Check SHA-256: f9038a4512b649d45c1bc08a2f26232a75c08622f8a05fc27305c90997eda118.
Both agents had access to the private registry; that access is not guaranteed
for other collaborators. One agent read 30,145 local file bytes during the
cold walk, plus command outputs and private registry content; not a token count.

## Deterministic validation

Commands executed from the checkout:

- `python3 -B context/tests/test_control.py`: **19/19 passed**.
  Included normal handoff; missing inputs/state; contradictory policy, policy
  type conflict, scope escalation; task and module cycles; missing producer;
  recovery before and after the output; corrupt output, changed input and
  tampered completion; rejected MAIN/merge; symlink and duplicate JSON keys;
  Fork/Diff/Rollback plan; single-writer exclusion.
- `python3 -B context/tests/benchmark.py`: 10/10 fixture workflows and
  10/10 recovery replays completed.
- `node --check app.js`: pass, before and after additions.
- `python3 -B tests/taxonomy.py`: pass before and after; 155 unique labels,
  25 specifications, 250 stream checks, integration and CLI cases.
- `python3 -B tests/portfolio.py --replay`: pass before and after;
  125 operation examples and all 125 commands replayed through launcher.
  Clean archive/five-domain workflow passed.
- `python3 -B context/control.py Audit`: final completed run passed.

No existing application file was changed. The browser, workstation, XFCE and
native desktop test environments were not exercised in this trial. The local
tests do not establish remote branch enforcement, cross-platform locking,
adversarial multi-writer protection, or power-loss durability.

## Benchmark snapshot

The benchmark uses a fixed fresh-run fixture and measures UTF-8 bytes of
declared routing, policy, task state, contract and taxonomy files against a
hypothetical broad load of those plus the repository's other selected Markdown
documentation. It is not a recorded historical prompting workflow or a model
token measurement. Ten runs of Print/Next/Next/Audit and ten interrupted
output replays of Next/Audit were timed, excluding temporary checkout setup.

| Measure | Result |
| --- | ---: |
| Scoped declared file bytes | 22,601 |
| Hypothetical broad-load bytes | 140,534 |
| Byte reduction in this constructed comparison | 83.92% |
| Median four-command fixture workflow | 258.80 ms |
| Median two-command recovery | 121.26 ms |
| Correct final-code cold tasks | 2/2 |
| Fixture workflows and recovery replays | 20/20 |

Times vary by hardware and load; byte counts are reproducible for the listed
file set at this revision. Script prints its exact file sets. No claim is made
about token savings, model accuracy over a historical baseline, or recovery
reliability outside the simulated interruptions. The final-code cold walk
demonstrates continuity without previous chat context, not general effectiveness.

## MAIN gate

Owner review of this exact DEV integration and the corresponding CommonWorks
reference commit is required. Neither the full DEV branch nor previous unrelated
work is approved by this experiment. No automatic merge or production rollout.

## Concurrent DEV update

Before publication DEV advanced to 30dd26073bebeb71916b3945df5c666a1460f625.
The changes were confined to the workstation documentation, CI and workstation
files (six paths). None intersected the 15 integration paths or the checkpoint
input hashes. Reconstructed those changes and retained the new upstream tree.
The benchmark above reflects the updated documentation scope; the cold-walk
run artifacts are unchanged and verified by Audit.

All 19 context tests and the original CLI/taxonomy/portfolio checks passed again on the updated DEV content.
