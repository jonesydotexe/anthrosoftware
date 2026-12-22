# EXPRESS-006 · Operation contracts

The existing CLI pair identifies each operation. Its application in Express
owns the behaviour. The taxonomy remains authoritative. These examples and
tests do not allocate new identifiers or implement a global registry.

Each command consumes one JSON object per line. The following preconditions
apply to the named group. Invalid input returns status 3 without output for
that record. An unknown application and operation pair returns status 2.
See [the executable contract tests](../../tests/express.py) for exact records.

## Recall

Supply a collection of text keyed by nonblank ID and a nonblank cue.
All return matches and references in lexical ID order. No hits yield two
empty arrays. Act owns storage. Know owns verification and integration.

| CLI pair | Result | Exclusion |
|---|---|---|
| recall remember | Case-folded substring hits, optional one-word typo cue as documented in Recall | No relevance scoring |
| recall recognise | Whole text equality after case folding | No identity verification |
| recall retrieve | Exact case-sensitive ID hit | No mutation |
| recall reconstruct | Join ID-prefix fragments with spaces, retaining every ID | No synthesis |
| recall recount | Label ID-prefix fragments with their IDs | No audience drafting |

## Speak

Supply nonblank intent and audience and optional context strings. Return
one addressed message. Only supplied material and fixed formatting are used.
Delivery requires a separate authorised action.

| CLI pair | Message body | Exclusion |
|---|---|---|
| speak say | Intent then points | No delivery |
| speak ask | Points then a question | No investigative reasoning |
| speak answer | Intent then supplied answer or absence notice | No inference |
| speak tell | Intent then numbered points | No scheduling |
| speak discuss | Intent and bullets followed by a feedback invitation | No decision |

## Plan

Supply 1–256 uniquely named tasks with positive integer minutes and optional
after lists naming existing tasks. Optional distinct resources default to self.
Start is a nonnegative minute and deadline cannot precede start. All return
schedule and conflicts. Cycles are reported with downstream blocked tasks.

| CLI pair | Schedule | Exclusion |
|---|---|---|
| plan intend | Sorted task IDs and total effort | No completion prediction |
| plan schedule | First-resource intervals and reported lateness | No calendar writes |
| plan prepare | Initially ready tasks and available resources | No launch |
| plan sequence | Dependency order with lexical ties by ready group | No preference ranking |
| plan allocate | Greedy earliest-resource intervals and reported lateness | No execution or optimality guarantee |

## Learn

Supply criteria with prompt, answer and optional hint. Grading requires a dated
response. Optional review_history holds a streak from 0 to 7 and a due date
required for positive streaks. Return feedback. Only apply and master also
return next_review. CELS owns formal competencies, curriculum and progression.

| CLI pair | Feedback | Exclusion |
|---|---|---|
| learn read | Prompt alone | No answer disclosure |
| learn study | Prompt, answer and hint | No credit |
| learn practise | Trimmed, case-folded equality | No schedule update |
| learn apply | Correctness and next review state | No competency update |
| learn master | Correctness, three-success milestone and next state | No certification |

## Think

Supply a nonblank question and optional context with alternatives, assumptions,
evidence strings and term definitions. Return interpretations, assumptions
and open_questions. These describe CLI behaviour. The browser map has its
own workspace model and offline lifecycle.

| CLI pair | Interpretation and questions | Exclusion |
|---|---|---|
| think reason | Literal mentions per alternative, ask for missing support | Know owns proof and inference |
| think consider | Distinct alternatives in supplied order, invite other explanations | Judge owns ranking |
| think question | Ask how to test assumptions or return the original question | Speak owns audience wording |
| think interpret | Expand supplied terms occurring in the question or ask for definitions | No canonical definitions or ROSE changes |
| think understand | Assemble question, options, evidence and matched definitions, request missing observations | No decision or hypothetical simulation |

## Integration and issue register

Run python3 tests/taxonomy.py for CLI checks, python3 demos/test_demo.py
for route restrictions and python3 demos/browser_test.py for Chromium.
Recall matches can be passed explicitly as Speak points. A selected Think
question can be used as Speak intent. No operation silently calls another.

The four local editors share local.mjs for same-origin requests to the
existing loopback runner and for explicit file downloads. The runner still
enforces request size, token and origin. Think keeps its separate offline
shell. Infrastructure owns any wider extraction and registry validation.
Security review should retain the route exclusions and user-controlled exports.

The Think #40 and Express #55 tips changed the same exclusion list.
These checks are now independent. Earlier Express branches still contain
the overlapping edit. If #40 lands first, reconcile the stack before merging.
If Express lands first, recheck #40 against the final DEV tree. Operations
controls integration order. Do not promote individual intermediate branches
on the strength of a combined local test.

All five applications remain M2. Outstanding checks include hosted validation,
physical devices and screen readers. The next milestone is Think integration
review. No automatic release or change to branch protection follows.
