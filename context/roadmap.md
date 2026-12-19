# ICM integration roadmap

Progress is evidence-led. The pilot has a separate task catalog for the two
runnable module-audit steps. This roadmap is a review checklist, not a second
execution queue.

| Stages | Evidence / gate |
| --- | --- |
| 01–02 reference and ecosystem audit | audit.md; CommonWorks private registry and audit |
| 03–05 map primitives, gaps, spec | specification.md, audit.md, decisions.md |
| 06–09 DEV adapter, discovery, state, commands | control.py, AGENTS.md, policy.json, tasks.json |
| 10 dependency resolution | inventory action, existing canonical manifests; private access needed for CommonWorks |
| 11 structural validation | tests/test_control.py |
| 12 cold walk | results.md |
| 13 benchmark | results.md; scope bytes and fixture execution only |
| 14 rollback/migration | specification.md |
| 15 submit for MAIN approval | review exact revision; never automatically merge |

Remaining beyond this pilot: repeat real workloads with consenting human and
independent model contributors, measure baseline task accuracy, context tokens
and recovery reliability, verify remote protections, resolve licence terms,
then decide adoption. HFIL remains dormant; no commercial or research data is
processed by the pilot.

## 17 December 2026 checkpoint

Stages 01–14: bounded DEV deliverables produced and local tests executed;
review the explicit limits in results.md. Stage 15: owner approval pending.
The task catalog is complete for this pilot. Further workflow expansion,
controlled cross-model trials and MAIN adoption are not pre-authorised.
