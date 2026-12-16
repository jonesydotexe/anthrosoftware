# decide · DEV prototype

Run with Python 3.11 or later from the checkout. Each [input record](cli.md) stands alone. The command writes a decision to standard output. It never changes files, runs the selected option or creates a Git commit.

```sh
printf '%s\n' '{"options":["B","A"],"constraints":{"B":["Awaiting quote"]}}' |
  python3 anthro decide select
```

This selects A and retains B's missing quote in `unresolved_conditions`.

Supply `options` as an ordered, nonempty array of distinct, nonblank string IDs. IDs are case sensitive. Optional `constraints` maps those IDs to arrays of distinct, nonblank descriptions of unresolved conditions. An absent entry or empty array means eligible. The caller assesses conditions before invoking the command.

| Operation | Behaviour |
| --- | --- |
| select | Select the first eligible option. Defer if every option is blocked. |
| accept | Record approval of one eligible option. |
| reject | Record rejection of one option, including a blocked option. |
| commit | Record a final choice of one eligible option. No prior state is inferred or checked. |
| defer | Postpone the decision for the supplied options. |

Supply a nonblank `rationale` for every operation except select, which supplies a default if omitted. Each response includes `decision.status`, `decision.option`, `decision.rationale` and the map of unresolved conditions. Deferred records have a null option. A deferral is a valid result. Invalid requests stop the stream with exit 3.

## From ranking to selection

```sh
printf '%s\n' '{"weights":{"fit":1},"option_scores":{"A":{"fit":2},"B":{"fit":3}}}' |
  python3 anthro weigh rank |
  python3 -c 'import json,sys
for line in sys.stdin:
    print(json.dumps({"options": json.loads(line)["ranking"]}))' |
  python3 anthro decide select
```

B ranks first and is selected. Use an explicit adapter because a criterion ranking from weigh prioritise has a different meaning. Run `python3 tests/decide.py` for subprocess tests or `python3 tests/taxonomy.py` for the whole suite.
