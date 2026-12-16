# Choice integration audit · 16 December 2026

Run `python3 tests/choice.py` from the repository root with Python 3.11 or later. The [integration test](../tests/choice.py) uses the real launcher and synthetic supplier data. It demonstrates one decision policy. No new production command or default policy is installed.

## Handoffs

1. [weigh rank](weigh.md) ranks quality and support with weights 2 and 1. A outranks B.
2. [compare match](compare.md) aligns ranked IDs with delivery records in a different order. Preserve unmatched ranked IDs as blocked options.
3. [assess evaluate](assess.md) applies an inclusive five-day limit. Map both fail and unknown to constraints. This policy keeps missing evidence distinct from a measured failure.
4. [decide select](decide.md) takes the ranking as options and skips blocked IDs. Omitted constraints mean eligible. Retain the unresolved conditions separately.
5. [review reconsider](review.md) pairs the decision field with a separately reported outcome. It cannot verify the report independently.

| Delivery evidence | Report | Selection | Recommendation |
| --- | --- | --- | --- |
| A at limit, B eligible | A met goal | A | retain |
| A late, B eligible | B missed goal | B | reopen |
| A unknown, B eligible | Missing | B | gather evidence |
| A unknown, B late | No action, goal met | Deferred | remain deferred |
| A absent, B eligible | A used instead | B | reopen |

## Integration limits

The commands use distinct record shapes. The test adapter maps them explicitly and checks each process status before consuming output. A malformed second record can leave a valid first line on stdout. Discard the batch on failure when selection depends on all records. A plain shell pipeline can mask an earlier failure.

These fixtures exercise one operation per application. Individual application tests cover the other operations. This audit does not establish production readiness or native POSIX portability.
