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

1. IMAGINE-001 · Portray. Run python3 demos/serve.py, select Portray, expand **All operations · JSON editor** and choose draw,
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

## Semantic audit evidence

Use the existing two-token CLI key as the stable reference here. Its first token
owns the operation. Infrastructure owns any permanent registry and validation.
The shared [stream contract](cli.md) applies throughout. Each row inherits its
application constraints. Exclusions limit responsibility, even where the current
parser tolerates unused fields. Positive fixtures and rejection cases run in
tests/portfolio.py. Invalid records exit 3 without emitting a result.

- Create takes a nonblank brief up to 512 characters and optional constraints
  per [Create](create.md). Each operation constructs a fresh world_specification
  with its own stage and all earlier fields. No operation mutates a previous draft.
- Explore takes a valid world_specification and existing starting_point (explicit
  or inherited). Graphs carry 1–64 unique place IDs and valid undirected links,
  without loops or duplicates. All queries leave the map unchanged.
- Inhabit takes world_state with that graph, participant and action. Each success
  returns next_state with turn incremented once and events with one entry.
  Existing participants are required except on entry. Other actors are unchanged.
- Simulate uses integer model.initial and model.delta, optional seed (default 0)
  and parameters per [commands](commands.md). Runs produce synthetic state_history
  including initial values and outcome_summary with finals and extrema per delta.
  Model only returns settings. No output verifies an observation.
- Portray takes a scene with the graph directly or under world_specification.
  presentation_mode selects names (default) or ids. Each output is representation.
  Route operations require 1–257 adjacent valid IDs or default to the starting place.

| CLI key and owner | Additional precondition | Result | Excludes |
| --- | --- | --- | --- |
| create invent | Brief | Title and premise | Places |
| create design | Valid layout | Place IDs and start | Naming |
| create compose | Optional unique matching names | Named places | Links |
| create build | Ring needs at least three places | Connected links | Event prompts |
| create generate | Valid build inputs | Event per place | Acting on events |
| explore discover | Start only | Reachable IDs in breadth-first order | Target path |
| explore navigate | Known target | One shortest path or empty paths | Participant movement |
| explore search | Nonblank query | Reachable ID, name or event matches with paths | General text retrieval |
| explore investigate | Start only | Reachable IDs with distances and neighbours | Scene prose |
| explore wander | 0–256 steps, optional integer seed | One seeded walk stopping at isolation | Shortest route guarantee |
| inhabit embody | New actor, valid start, role | Actor at start | Re-entry |
| inhabit interact | Adjacent move | New place and prior location in event | Route planning |
| inhabit experience | Empty action | Local name, exits and prompt | Moving |
| inhabit adapt | Nonblank role | Role assignment and previous role | New participant |
| inhabit roleplay | Nonblank say | Speech recorded in event | Drafting or sending messages |
| simulate model | No runs or deltas | Normalised settings | Stepping |
| simulate predict | No runs or deltas | One trajectory | Repeated trials |
| simulate vary | At least two distinct deltas | One trajectory per supplied rate | Multiple seeds |
| simulate repeat | 1–32 runs, no deltas | One rate with successive seeds | Rate sweep |
| simulate experiment | Valid vary and run count | Same seed schedule across rates | Causal inference |
| portray describe | Graph | Connection sentences | Distance calculation |
| portray draw | Graph | Line coordinates and label anchors | Topology creation |
| portray animate | Valid route | Highlight frames every 500 ms | Video encoding |
| portray depict | Graph | Place cards with captions and exits | Route chronology |
| portray narrate | Valid route | Ordered arrival prose | Inventing a path |

### Open questions for shared review

- Operations — Decide whether Explore navigate and Relate trace remain separate
  adapters over one shortest-path service. Both use sorted breadth-first search.
  World places and tagged entities have different contracts and unreachable results.
- Infrastructure — Assess that shared traversal and whether Portray should expose
  explicit endpoint identities for renderers. The preview currently matches unique
  grid coordinates. It delegates geometry to draw and never computes reachability.
- Operations — Confirm the boundary between Explore investigate (reachable graph),
  Inhabit experience (one actor turn) and Portray describe (whole scene).
  Keep cue retrieval in Recall, audience drafts in Speak, collection changes in
  Store and document edits in Work. Browser download exports the submitted input
  without changing a Store collection.
- Operations — Confirm single-run repeat and experiment semantics. Their results
  can coincide with predict and vary. Preserve allowed run counts pending review.
- ROSE — Review vocabulary mappings only after ownership decisions. No aliases added.

## IMAGINE-002 · Local scenario comparison

Run `python3 demos/serve.py`, open Simulate, expand **All operations · JSON editor** and select experiment.
The JSON is the source. Optional integer fields override a parsed copy only.
Try initial 5, steps 3, noise 0, seed 7, runs 2 and deltas -1, 2.
The synthetic finals are 2 and 11 respectively for both seeds. With noise,
each delta receives identical draws for the same seed and step count.
Min and max describe the sampled finals only. No ranking or recommendation
is made. The experiment uses the delta list in place of the model delta.

Save original JSON retains the submitted editor text. Save replay JSON
captures the effective input. Reset the example to clear overrides, paste
the replay into the same operation and run on the same engine version.
Copy result includes the synthetic flag, operation, source, input and result.
Save before another run, reset or navigation clears the displayed result.
No persistent history or changes to the CLI contract.

## IMAGINE-003 · Create and reopen a world

In the local Create preview, enter a brief, choose seed 1–99 and select a
chain, star or ring. The four named places stay fixed. The engine uses the
trimmed brief and seed for the title, premise and events. Links follow the
layout. Distinct seeds can produce similar stories.

Keep A captures a successful run. Change the seed and Keep B. Reopen either
slot to regenerate from its inputs without modifying the other slot. Clear a
slot before replacing it. These slots survive switching applications and
resetting the live example within the page. Refresh clears both. Save run
downloads the active CLI trace. For offline replay with the same engine,
paste the first record's input into Create → generate in the local JSON editor.

Open in Portray copies the active world into the draw editor as scene.
Review the JSON and choose Run operation to render. Later scene edits leave
the kept briefs unchanged. Unkept edits are lost on navigation.

## IMAGINE-004 · Explore an island

Choose a start, destination and layout. Solid links show the shortest route.
Filled stops are reachable, including the start. The text lists reachable and
disconnected places. Split removes the Tower link from a copy of the chain.
Starting at the isolated Tower yields a one-place walk. Selecting the start
as destination gives a valid zero-hop route.

Walk seed and Walk steps control an independent walk from the same start.
The walk may revisit stops and does not aim for the destination. Replay routes
repeats the inputs. Save run captures the original Create result and the
effective map supplied to discover, navigate and wander. The guided example
uses four fixed stops. Use the JSON editor for arbitrary supported maps.
