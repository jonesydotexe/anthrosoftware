# KNOW-002 | Verify

Run locally with one JSON record per line. For example

```sh
echo '{"claim":"open","evidence":{"a":{"claim":"open","text":"opens at noon","reference":"schedule p.2","stance":"supports"},"b":{"claim":"open","text":"closed today","reference":"notice p.1","stance":"contradicts"}}}' | python3 anthro verify prove
```

The result reports conflicting annotations. Each structured source requires all four fields and an identical claim. References are opaque and never fetched. Plain text remains unassessed. Callers supply positions (supports, contradicts or unassessed) and retain original records. Verify cannot determine relevance, independence or reliability.

## Migration and decisions

- validate replaces complete/incomplete with sources_present/missing_sources. evidence_gaps lists missing required IDs.
- prove replaces the string verdict with assessment, basis, references and reported_positions. Conflict takes precedence over missing sources, then unresolved for gaps, reported_support or reported_contradiction for one-sided annotations, otherwise insufficient. Always inspect gaps. Citations here identify exact text only.
- inspect, validate and cite list case-sensitive literal matches bounded by non-word characters or string ends. Negations may match. authenticate emits no citations and checks only the claim digest.
- Shared tools.fields and tools.streams remain the only internal runtime dependencies. No ROSE, Think or CELS adapter required. Consumers must migrate verdict handling before adoption.

## Register

Define, Relate, Connect and Infer remain M2. Verify M1 on dev, M2 candidate here for annotated evidence review. KNOW-E002 and E003 addressed by bounded matching and availability labels. E001 empty rules, E004 key collisions, E005 merge precedence, E006 relationship origins and E007 inference uncertainty remain open.

Run python3 tests/portfolio.py --replay for all 125 operations plus evidence regressions covering boundaries, missing sources, conflicting positions, provenance and malformed annotations.
