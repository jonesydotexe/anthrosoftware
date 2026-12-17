# weigh · DEV prototype

Use Python 3.11 or later from the checkout. The standard library handles JSON and exact rational arithmetic. No external services are involved.

```sh
printf '%s\n' '{"weights":{"quality":3,"speed":1},"option_scores":{"A":{"quality":8,"speed":4},"B":{"quality":6,"speed":9}}}' |
  python3 anthro weigh rank
```

The result is `{"ranking":["A","B"]}`. A scores 7 and B scores 6.75. Higher scores win. Supply comparable scales and convert lower-is-better measures before ranking.

| Operation | Input | Result |
| --- | --- | --- |
| prioritise | weights only | ranking of criterion IDs by descending weight |
| balance | weights only | contributions keyed by criterion, each weight divided by the total |
| value | both fields | contributions keyed by option then criterion, each score multiplied by its normalised weight |
| score | both fields | contributions keyed by option, summing the weighted terms |
| rank | both fields | ranking of option IDs by descending weighted score |

Use nonempty objects with nonblank IDs. Weights must be nonnegative with a positive total. Each option must supply exactly the weighted criteria, including those with zero weight. Negative scores are allowed. Supply JSON numbers with magnitude below 10^31 and at most 30 decimal places. Decimal exponents outside −30 to 30 are rejected.

Ties use ascending Unicode code point order of case-sensitive IDs. Numeric results are decimal strings rounded to 28 significant digits. Rankings use exact values before rounding. Displayed shares may not sum exactly to one.

Follow the [stream contract](cli.md). The rank output can be mapped to the [decide](decide.md) options field. The decide tests exercise this handoff through both commands. Run `python3 tests/weigh.py` for focused checks or `python3 tests/taxonomy.py` for all CLI tests.
