# IMAGINE-001 · Adventure

Baseline dev and main 7ed38bc. The domain accent is #e1b68c.
M2 here means a useful end-to-end local task with editable input, reusable output
and repeatable tests. The repository's L3 prototype inventory uses a separate scale.
No M3 claim pending usability, recovery and accessibility checks.

| Application | Canonical operations in order | Evidence for M2 | Remaining gap |
| --- | --- | --- | --- |
| Create | invent, design, compose, build, generate | Seeded brief to world. tests/create.py covers 190 layout and size combinations. | Only build and generate yield linked maps. No stage editor. |
| Explore | discover, navigate, search, investigate, wander | Reachability, shortest routes and seeded walks. tests/explore.py includes disconnected maps. | No visual route selection. |
| Inhabit | embody, interact, experience, adapt, roleplay | Participant turns return next state and events. tests/inhabit.py checks replay and isolation. | Manual state transfer and rollback. |
| Simulate | model, predict, vary, repeat, experiment | Integer accumulation, seeded histories and parameter comparisons in tests/portfolio.py. | Raw JSON obscures comparisons and synthetic status. |
| Portray | describe, draw, depict, animate, narrate | Connections, geometry, cards, timed frames and route prose in tests/portfolio.py. | Baseline draw and animate produce data only. |

All five use tools/<app>.py through anthro, with zero required application
dependencies. Explore, Inhabit and Portray reuse tools/world.py. Simulate uses
Python Random and tools/fields.py. Create and Explore use deterministic hashing.
No external model required. The root viewer and public demo catalog offer navigation.
The private runner exposes all 25 Imagine operations through editable JSON.
No standalone Imagine app was found. Open Think and Infrastructure work is
outside this baseline. Preserve the publication scope established by PR #39.

## Priority order

1. IMAGINE-001 · Portray. Run python3 demos/serve.py, select Portray and draw,
   edit the example and run. Check the numbered map against its link list.
   Save input JSON captures the last successful source. Paste it back to replay.
   Save before reset or navigation. No automatic persistence. Grid lines may
   overlap on dense maps, so the list is authoritative for reading connections.
2. IMAGINE-002 · Simulate. Label every result as synthetic. Compare final ranges
   by delta, retain seeds and source, verify paired runs and boundary rejection.
3. IMAGINE-003 · Create. Preview linked outputs with explicit Portray handoff.
   Preserve the original brief and allow two seeded variants to be reopened.
4. IMAGINE-004 · Explore. Highlight valid routes on the same map. Exercise
   disconnected destinations and replay wander with an identical seed.
5. IMAGINE-005 · Inhabit. Chain turns with explicit undo, branch from a prior
   state and replay two participants without overwriting the source.

Each browser increment needs keyboard, narrow viewport, contrast and recovery
checks. Browser testing alone cannot establish WCAG conformance.

## Handover prompts · pending

- Infrastructure — Review extracting the coordinate renderer when Explore needs
  it. Retain world.py validation and separate simulation histories from graph state.
- Security — Review imported scene limits, literal text rendering and local
  downloads before adding file import or persistent history.
- Operations — Review the proposed order and local-only scope before scheduling
  any public application release. No change to the taxonomy or Pages allowlist.
