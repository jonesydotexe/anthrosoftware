# JUDGE-001 · Choice maturity register

Baseline dev 7ed38bc, shared with main at audit. The provisional taxonomy remains authoritative. M2 means an independent local workflow with tested inputs and outputs. The catalog's L3 prototype label is a separate scale.

| App | Tested operations | Level | Local Choice example | Gap |
| --- | --- | --- | --- | --- |
| [assess](assess.md) | observe, identify, measure, estimate, evaluate | M2 | evaluate delivery days | Guided checks added here, whole numbers only |
| [weigh](weigh.md) | value, prioritise, balance, rank, score | M2 | rank and score two suppliers | Expose contributions and ties for arbitrary options |
| [compare](compare.md) | match, contrast, distinguish, test, eliminate | M2 | match supplier IDs | Show keyed record changes beyond matches |
| [decide](decide.md) | select, accept, reject, commit, defer | M2 | select first eligible or defer | Capture explicit human choice and reasons |
| [review](review.md) | check, reflect, revise, confirm, reconsider | M2 | compare decision to reported outcome | Explain conflicts and missing outcomes separately |

All five have zero declared application dependencies. Each runs through anthro, tools/streams.py and its own Python 3.11+ standard library module. Optional transfers include ranking to options and decision to review. The local runner uses loopback HTTP, a session token and CLI subprocesses. Public demos list operations only. Local users can edit JSON, reset and copy results. Choice models synthetic suppliers and must not be treated as approval to act.

## Guided Assess

Run `python3 demos/serve.py`, open the printed address and choose assess. Enter `10, ?, 11` and maximum 10. Expect failure at position 3 and missing evidence at 2. Remove the last reading for unknown. Remove the gap for pass. Positions start at one in prose and zero in raw output. Limits are user assumptions. The engine compares supplied evidence without verifying it. The summary is a finding, never a decision. Inputs are temporary.

The existing browser JSON path uses JavaScript numbers and can round precise input. The guide restricts values to safe integers. Use CLI for exact decimals. No new services, persistence or taxonomy changes.

## Proposed order

1. JUDGE-002 Decide. Separate suggestion from explicit selection or deferral. Retain constraints and rationale. Test blocked choices and pass the record to Review.
2. JUDGE-003 Review. Accept a prior record and observed outcome. Test contradictory, incomplete and deferred cases without modifying the original.
3. JUDGE-004 Compare. Align two sets by key. Test additions, removals, changed fields and duplicate keys.
4. JUDGE-005 Weigh. Show criterion contributions, exact ties and weight changes. Send ranking only on request.
5. JUDGE-006 Assess and shared acceptance. Check decimal fidelity, keyboard and screen reader use, mobile layouts, both themes and error recovery before individual M3 promotions.

Reproduce with `python3 tests/portfolio.py --replay`, each `python3 tests/APP.py` and `python3 demos/browser_test.py` with Playwright Chromium. Browser automation alone cannot certify WCAG 2.2 AA.

## Handover prompts · pending

- Operations — Review the proposed order and coordinate shared demo edits with Think before integration. No release requested.
- Infrastructure — Assess a lossless numeric transport for the local runner before expanding decimal entry.
- Security — Review the loopback boundary before adding persistent or imported decision records.

Route evidence verification and inference to Know, deliberation to Express, hypothetical generation to Imagine and separately authorised execution to Act. No downstream tool is invoked automatically.
