# JUDGE-001 · Choice maturity register

Baseline dev 7ed38bc, shared with main at audit. The provisional taxonomy remains authoritative. M2 means an independent local workflow with tested inputs and outputs. The catalog's L3 prototype label is a separate scale.

| App | Tested operations | Level | Local Choice example | Gap |
| --- | --- | --- | --- | --- |
| [assess](assess.md) | observe, identify, measure, estimate, evaluate | M2 | evaluate delivery days | Guided checks added here, whole numbers only |
| [weigh](weigh.md) | value, prioritise, balance, rank, score | M2 | rank and score two suppliers | Guided contributions and ties, two criteria |
| [compare](compare.md) | match, contrast, distinguish, test, eliminate | M2 | match supplier IDs | Guided snapshot comparison, safe integers |
| [decide](decide.md) | select, accept, reject, commit, defer | M2 | guided selection or deferral | Two suppliers only |
| [review](review.md) | check, reflect, revise, confirm, reconsider | M2 | compare decision to reported outcome | Guided findings from reported evidence |

All five have zero declared application dependencies. Each runs through anthro, tools/streams.py and its own Python 3.11+ standard library module. Optional transfers include ranking to options and decision to review. The local runner uses loopback HTTP, a session token and CLI subprocesses. Public demos run examples in Pyodide. Guided Judge panels use the local runner. Local users can edit JSON, reset and copy results. Choice models synthetic suppliers and must not be treated as approval to act.

## Guided Assess

Run `python3 demos/serve.py`, open the printed address and choose assess. Enter `10, ?, 11` and maximum 10. Expect failure at position 3 and missing evidence at 2. Remove the last reading for unknown. Remove the gap for pass. Positions start at one in prose and zero in raw output. Limits are user assumptions. The engine compares supplied evidence without verifying it. The summary is a finding, never a decision. Inputs are temporary.

Local Judge JSON editors preserve numeric tokens. Guided fields remain integer-only. Public browser execution still uses JavaScript numbers.

## Proposed order

1. JUDGE-002 Decide. Guided implementation in this draft, see below.
2. JUDGE-003 Review. Guided implementation in this draft, see below.
3. JUDGE-004 Compare. Guided implementation in this draft, see below.
4. JUDGE-005 Weigh. Guided implementation in this draft.
5. JUDGE-006 Assess and shared acceptance. Check decimal fidelity, keyboard and screen reader use, mobile layouts, both themes and error recovery before individual M3 promotions.

Reproduce with `python3 tests/portfolio.py --replay`, each `python3 tests/APP.py` and `python3 demos/browser_test.py` with Playwright Chromium. Browser automation alone cannot certify WCAG 2.2 AA.

## Handover prompts · pending

- Operations — Review the proposed order and coordinate shared demo edits with Think before integration. No release requested.
- Infrastructure — Assess a lossless numeric transport for the local runner before expanding decimal entry.
- Security — Review the loopback boundary before adding persistent or imported decision records.

Route evidence verification and inference to Know, deliberation to Express, hypothetical generation to Imagine and separately authorised execution to Act. No downstream tool is invoked automatically.

## JUDGE-002 · Guided Decide

In the local runner open Decide → Guide a supplier decision, or start in Choice.
Run the workflow to see the ranking and eligibility. Delivery over the limit
or missing delivery evidence blocks that supplier. The first eligible supplier
is a suggestion only. Select any eligible supplier or explicitly defer, enter
a rationale and send to Review. Editing evidence clears the draft. Reported
outcomes start unknown and are independent of the decision.

The guide puts the human target first for select, retains all constraints
and checks the returned target, status and rationale before handing off.
Defer keeps the ranking and has a null target. Review receives the exact
decision and reported outcome. Inspect the engine outputs for unresolved
conditions. No external action or persistent record is created.

## JUDGE-003 · Guided Review

In the local runner choose Review. Paste the inner decision object, or
use the latest Choice decision after sending a selection or deferral.
The page keeps one frozen copy in memory until replaced or reloaded.
Restoring it clears observations. Edits affect only the working copy.
No file, browser storage or external action is involved.

Report what happened independently. Unknown omits the option, no option
used supplies null, and an observed option uses its exact ID. An unknown
goal is omitted. Review.reconsider returns every discrepancy and one
recommendation. A contradiction takes precedence over missing evidence.
Try a deferred decision with a met goal and no action, then report an
option instead. Expect remain deferred followed by reopen. Neither
recommendation executes a change or verifies the reported evidence.

## JUDGE-004 · Guided Compare

Choose Compare in the local runner. Supply two JSON arrays and an exact
match key. The example adds C, removes B and changes A's days from 5 to 4.
Match aligns unique string or integer IDs. Contrast reports added, removed
and changed IDs. Distinguish identifies changed top-level fields including
nested value changes. The guide shows before and after values. Absent
fields differ from null. Reordering records alone produces no differences.

Duplicate IDs, duplicate JSON fields, missing keys and invalid rows stop
comparison without editing either input. Use the CLI for numeric literals
other than plain safe integers. No merge, ranking or decision is performed.

## JUDGE-005 · Guided Weigh

In local Weigh add or remove options and give each a distinct ID. Use integer
quality and support scores from 0 to 10 and weights from 0 to 100. At least
one weight must be positive. Rank, value and score supply the ordering,
criterion contributions and totals. Shared integer numerators identify exact
ties even when displayed contributions round. Changing inputs clears results.

Send ranking to Decide opens a blank choice. Add blocking conditions,
choose an eligible ID or defer and supply a rationale. Record decision
makes the result available in Review for the current page session.

## JUDGE-006 · Shared acceptance

Run python3 demos/browser_test.py with Chromium and the staged browser runtime.
The Judge matrix activates all five guides by keyboard at 390 and 1440 CSS
pixels in light and dark modes, checking focus, status feedback and overflow.
The local editor sends a single JSON object as text under the existing
session and size controls. Decimal limits still belong to each CLI. Assess
must fail a reading of 9007199254740992.1 against a maximum of 9007199254740992.
Duplicate members and multiple records must fail before a valid retry.

Manual checks outstanding before maturity promotion include real Android
touch and zoom, screen reader announcements, sequential Tab navigation,
visible focus and contrast review. No WCAG conformance claim.

## JUDGE-007 · Semantic audit

Reviewed the provisional core/taxonomy.json and the five Judge modules at
4fdd7ce. The headings below give the canonical owner. Combine the owner and
verb with a space to obtain the existing CLI key. These keys identify the
contracts in tests/portfolio.py. The taxonomy does not supply independent,
rename-stable operation IDs. Infrastructure should map existing keys to its
registry before any rename. No IDs, aliases or operations are allocated here.

Each section states shared inputs, rejection conditions and exclusions.
Each row adds the operation-specific precondition and result. These are
current behaviours. Delegation notes describe responsibility boundaries,
not automatic calls. Invalid input returns CLI status 3 with no output for
the rejected record. Earlier valid stream records remain emitted.

### assess

Supply observations as a list of supported numbers or nulls. Optional
criteria contain inclusive min and/or max bounds in ascending order.
Every result includes evidence_gaps with zero-based null positions.
Verify owns source checks. Simulate owns projections.

| Verb | Contract for findings |
|---|---|
| observe | Count total and available readings without judging them. |
| identify | Require a bound. Return outside positions for measured breaches only. |
| measure | Return observed min and max as strings, or nulls without data. |
| estimate | Return the arithmetic mean of available values as text or null. No forecast. |
| evaluate | Require a bound. A breach means fail, otherwise gaps or no values mean unknown, otherwise pass. |

### weigh

Require named nonnegative weights with positive total. A scoring matrix
means nonempty option_scores with exactly the weighted criteria per row.
Weights-only calls reject option_scores. Calculations use fractions, with
decimal strings for display. Decide owns the human choice.

| Verb | Input and result |
|---|---|
| value | Matrix → contributions by option and criterion, each score times its weight share. |
| prioritise | Weights only → ranking of criterion names by descending weight. |
| balance | Weights only → contributions as normalised shares. No resource allocation. |
| rank | Matrix → ranking of options by descending exact total. Both rankings break equal values by ascending name. |
| score | Matrix → contributions as totals per option, without ordering advice. |

### compare

Require two arrays in records and a common match_key. IDs must be unique
per side and either integers or nonempty strings. Text and integer IDs
differ. Row order does not affect equality. Connect owns combined datasets.

| Verb | Result and exclusion |
|---|---|
| match | matches lists shared IDs in left order, without resolving fields. |
| contrast | differences lists added, removed and changed IDs. |
| distinguish | differences gives sorted changed field names per changed shared ID. Missing differs from null. |
| test | matches is a Boolean for whole keyed equality, not evidence validity. |
| eliminate | differences lists left-only IDs. No record is deleted. |

### decide

Require distinct nonblank option strings and at least one option. Optional
constraints map known IDs to distinct nonblank conditions. Nonempty lists
block selection. Results contain decision (status, option, rationale) and
unresolved_conditions. Require a nonblank rationale except when omitted
for select. Act owns execution and storage. Think owns deliberation.

| Verb | Preconditions and resulting decision |
|---|---|
| select | First eligible in supplied order becomes selected. All blocked returns deferred with null option. The guide checks explicit intent before handoff. |
| accept | One unblocked target → accepted. No execution. |
| reject | One target, possibly blocked → rejected. The target remains recorded. |
| commit | One unblocked target → committed. No write or scheduling. |
| defer | Any valid list → deferred with null option even if eligible choices exist. |

### review

Require the inner decision record and an outcome object. Deferred requires
a null target. Other supported statuses require a nonblank target.
An omitted outcome option means unknown, explicit null means no action.
goal_met accepts Boolean or null. Every operation returns discrepancies.
A reported outcome is supplied evidence. Verify owns corroboration.

| Verb | Result and exclusion |
|---|---|
| check | Return discrepancies alone for unknowns, mismatches, prohibited actions and missed goals. |
| reflect | recommendations repeats the rationale and observations without interpreting motives. |
| revise | recommendations supplies action codes per issue. Plan owns replanning. |
| confirm | recommendations.confirmed requires no issues and a non-deferred decision. No authority is granted. |
| reconsider | recommendations.next prioritises reopen over gather_evidence, then remain_deferred or retain. No replacement decision is issued. |

### Open questions for Operations

1. Compare match and Know Connect link both intersect IDs. The paired
   regression uses the same text rows. Match yields B then A. Link yields
   A then B plus a conflict. Decide whether to share indexing through
   Infrastructure while retaining distinct order, type and conflict rules.
2. Decide accept and commit have the same validation and differ only in
   status. Review treats them alike. Define the lifecycle distinction
   before relying on commitment as a stronger guarantee. Neither invokes Act.
3. Explicit defer and all-blocked select can produce identical records.
   Review receives only the inner decision. It cannot establish human intent
   or recover constraints from that record. Decide whether provenance is
   required before extending the handoff. Keep current contracts meanwhile.

ROSE should review terminology after Operations resolves these questions.
Security retains responsibility for authorisation boundaries. No maturity
promotion follows from lexical uniqueness.

Run `python3 tests/portfolio.py --replay` for the global name and shape
checks, 25 exact-result and 25 invalid-input Judge cases, the paired
Compare/Connect regression and the full launcher replay. This is a domain
regression suite, not a substitute for Infrastructure's shared registry.

## JUDGE-008 · Optional local history

In local Review expand Local decision history and load the current revision.
Save the latest guided choice or deferral explicitly. Only status, option and
rationale are saved. Conditions, outcomes and unrecorded drafts stay outside
the archive. Records are unencrypted. Use synthetic inputs. IndexedDB is
scoped to the browser profile, host and port. Export the selected text
before clearing site data. A checksum detects accidental edits and cannot
establish authorship.

Preview a version 1 snapshot or the previous save. Inspect every entry,
check replacement consent and restore. One prior revision remains available.
Invalid snapshots and stale writes leave storage unchanged. Limits are 100
decisions, 4096 characters per field and 500000 encoded body bytes.
The transaction adapter derives from INFRA-021 with an isolated database.
The shared implementation is still Think-specific. Consolidation is pending.
