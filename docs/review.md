# review · DEV prototype

Use Python 3.11 or later. Copy the decision field from [decide](decide.md) and supply an outcome. Keep unresolved conditions with the original record. This command checks only the decision and reported outcome.

```sh
printf '%s\n' '{"decision":{"status":"selected","option":"A","rationale":"budget"},"outcome":{"option":"B","goal_met":false}}' |
  python3 anthro review revise
```

This returns the discrepancies `option_mismatch` and `goal_missed` and recommends `reconcile_execution` and `revise_plan`. No decision is modified.

| Operation | Result |
| --- | --- |
| check | List discrepancies and evidence gaps. |
| reflect | Pair the original rationale with the observed outcome. |
| revise | Suggest one action per discrepancy or gap. |
| confirm | Confirm only a consistent, non-deferred decision with a reported successful goal. |
| reconsider | Recommend reopening on conflict, gathering evidence for gaps, or retaining the current choice or deferral. |

The outcome object requires no minimum number of fields. Omit option when unknown. A null option explicitly reports no action. Supply a nonblank ID for an observed action. Set goal_met to true or false, or omit it or use null for unknown. The caller assesses the goal. Confirmation does not independently verify evidence or establish causation.

Selected, accepted and committed choices expect the recorded option. A rejection expects the rejected option to be absent. A deferral expects no action. Known conflicts take priority over missing evidence when reconsidering.

Follow the [stream contract](cli.md). Run `python3 tests/review.py` for subprocess checks or `python3 tests/taxonomy.py` for the full suite.
