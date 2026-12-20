# Command guide · DEV

Run `python3 anthro APP OPERATION` from the checkout with Python 3.11 or later. The commands use the standard library and [line-oriented JSON](cli.md). No service or package installation is required. The tools process the records you supply. Save any returned state you need for the next invocation.

## Find a working input for any command

```sh
python3 tests/portfolio.py --examples
python3 tests/portfolio.py --replay
```

The first prints an example for every registered operation. The second runs each example through a fresh launcher process and checks the output against the in-process result. The [tests](../tests/portfolio.py) also check expected values. Run `python3 tests/taxonomy.py` for the complete regression suite.

For example, allocate two tasks to two people starting at minute zero.

```sh
printf '%s\n' '{"tasks":{"read":{"minutes":20},"write":{"minutes":10}},"resources":["A","B"]}' |
  python3 anthro plan allocate
```

Both tasks can start together. Adding `"after":["read"]` to write makes it wait until minute 20.

## Choice

[assess](assess.md) measures numeric series. [weigh](weigh.md) ranks alternatives. [compare](compare.md) aligns keyed records. [decide](decide.md) records an explicit choice. [review](review.md) compares it with an outcome. The [integration audit](choice.md) demonstrates a complete example.

## Adventure

[create](create.md) builds maps. [explore](explore.md) finds routes. [inhabit](inhabit.md) applies one participant action per turn.

**simulate** models integer accumulation. Supply model with initial and delta. Parameters default to five steps and zero noise. Each step adds delta and a uniformly sampled integer from minus noise to plus noise. The optional integer seed defaults to zero. Model returns settings, predict returns one history, repeat runs multiple seeds, vary compares distinct deltas and experiment combines both. Supply parameters.deltas for vary or experiment. Steps are limited to 256, runs to 32 and deltas to 16. Results are synthetic scenarios.

**portray** accepts a scene containing world_specification and an optional path of adjacent place IDs. Use presentation_mode names or ids. Describe lists connections, draw emits line and label coordinates, depict returns place cards, animate emits half-second frame instructions and narrate follows the path in text. The output contains data for a renderer. No video is generated.

## Desk

These tools work with supplied data. They do not start host processes, send keystrokes or change files.

- **launch** takes application_id and the prior session_state as lifecycle_action, initially an empty object. Open creates a session, start activates it, switch activates another open or paused session, resume activates a paused session and close removes one. Only one session can be active.
- **command** accepts tool_id work, compare or assess plus a permitted operation. Direct lists the route and accepted input fields. Execute runs one arguments object, automate runs an array of up to 100 records. Control maps a paused boolean to a queue status. Stop returns an empty pending list and the supplied queue length as cancelled. Queue state is caller-owned. There is no background scheduler.
- **work** takes document text and instructions. Write uses append, edit uses find and replace, calculate takes operator sum, min or max on whitespace-separated integers, process takes mode sort, unique or trim on lines, and produce takes a title for Markdown output.
- **arrange** takes bounds [width,height] and a surfaces object keyed by ID, each value [x,y,width,height]. Use layout_rules.offset for move, size for resize, edge for align, origin and gap for horizontal group, or columns for tile. Positions and sizes are integer pairs. Results must fit the canvas.
- **store** takes collection with items and archive text maps, object_id and optional storage_request. Save takes value and requires replace=true to overwrite. Load returns the text in receipt.value. Copy requires an unused to ID. Archive moves an item into the archive map. Delete requires confirm equal to object_id. Pass object_state as the next collection.

## Knowledge

- **define** takes term, context with scope and meaning, and optional examples. Name derives a lookup key, classify returns a supplied class, specify assembles a structured definition, explain formats text, and clarify requires a contrast.
- **relate** takes entities mapping IDs to tag lists. Associate finds shared tags. Correlate reports Jaccard overlap for overlapping pairs. Map adds optional relationship_rules.links to the shared-tag graph. Trace finds a shortest path between start and end. Contextualise reports neighbours' additional tags relative to start.
- **verify** takes a claim and evidence mapping source IDs to text. Inspect counts mentions, validate checks required source IDs, cite finds literal substrings, prove checks an exact statement, and authenticate compares the claim's UTF-8 SHA-256 with criteria.sha256. An exact match cannot establish truth, authorship or source trust.
- **connect** takes two datasets of string-valued records and field_mapping containing left and right key names. Link finds common IDs, join pairs matches, integrate includes unmatched rows, merge flattens records with left precedence and reports conflicts, and synthesise returns counts.
- **infer** takes premises and inference_rules. Map each conclusion to required facts under if_all. Deduce runs one round, derive repeats until stable and conclude tests goal. With at least two samples containing the premises, induce reports strict-majority tags and generalise reports unanimous tags. These sample patterns are tentative.

## Tools

- **recall** takes cue and a collection of text keyed by ID. Remember uses substring search, recognise uses whole text, retrieve uses an exact ID, reconstruct joins fragments by ID prefix, and recount lists labelled fragments. Prefix results use lexical ID order. See [Recall](../apps/recall/README.md) for optional typo matching and the local source browser.
- **speak** takes intent, audience and optional context strings. Say combines them, ask formats a question, answer uses supplied points, tell numbers them and discuss drafts a discussion prompt. All messages stay local.
- **plan** takes tasks keyed by ID with positive minutes and optional after IDs. Resources default to self. Constraints use start and deadline in minutes. Intend totals effort, prepare lists initial tasks, sequence orders dependencies, schedule uses one worker and allocate greedily assigns the earliest available worker. Cycles and missed deadlines appear in conflicts. The allocation is a heuristic. See the [Plan workspace](../apps/plan/README.md).
- **learn** takes criteria.prompt and criteria.answer. Read hides the answer, study reveals it with an optional hint, and practise checks attempt.response after trimming and case folding. Supply attempt.date as YYYY-MM-DD. Apply schedules delayed review and master also reports a three-success milestone. Return next_review as review_history. Due successes advance through 1, 3, 7, 14, 30, 60 and 120 days. Early successes preserve the due date. Errors reset to tomorrow. This is a recall exercise, not CELS mastery certification. See the [Learn workspace](../apps/learn/README.md).
- **think** takes a question and context containing alternatives, assumptions, evidence and a terms map. Reason identifies literal mentions, consider lists distinct alternatives, question prompts tests of assumptions, interpret expands matching terms and understand assembles the supplied notes. There is no model inference or ROSE integration.
