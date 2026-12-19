# Strategic reference and architectural audit

Reviewed 2026-12-17. **STAR reference, DEV experiment only.**

## ICM reference

- Source: https://github.com/RinDig/icm-architect/tree/8bc2f5610d3843b3ffa31a142effe6b6337fef3c (25 tracked blobs, complete recursive tree).
- Licence: MIT, copyright 2026 Jake Van Clief; no upstream code or template copied.
- Research: Van Clief and McDermott, arXiv:2603.16021v2, 18 March 2026,
  https://arxiv.org/abs/2603.16021 (preprint; paper CC BY 4.0).
- README and SKILL describe build and restructure modes; four references cover
  context hierarchy, five forms, system mapping and source-backed bundles.
  Fourteen templates (including source/claim contracts and keep-out rules)
  illustrate proposed structures; the repository contains no complete runnable
  example workspace, packaged test suite, or workflow execution engine.
- Four optional Python scripts: index regenerates Markdown catalogs; links
  checks relative links and input paths (working paths can pass if parent exists);
  quotes checks normalized text, positions and keep-out phrases (not literal
  equality, provenance or semantic fairness); viz renders graphs and relies on
  remote JavaScript libraries at view time. The visualization inserts parsed
  Markdown into HTML; do not use it on untrusted documents without sanitization.
- Paper reports concrete sequential production workflows and practitioner
  observations, but no controlled cross-model comparison. Self-selection,
  self-reporting and one model family limit generalization. Its context size
  examples are not measured AnthroSoftware savings. High concurrency, real-time
  collaboration and dynamic branching are outside the method's sweet spot.

## Assessment

| Primitive | Adopt experimentally | Reject / defer |
| --- | --- | --- |
| Sequence | Explicit dependencies and pure checked handoffs | Directory numbering as sole dependency or approval truth |
| Shelf | Uniform task records and evidence artifacts | Duplication of existing registries |
| Catalog | Short entry/routing files | Whole-repository ingestion or vendor memory |
| Contract | Exact declared inputs, scoped action, check | Unconstrained instructions or agent compliance as security |
| State | Atomic durable checkpoint, content digests, Git history | Output existence alone as success |
| System/context map | Derive from existing manifests and source | Reorganizing trees or duplicating metadata |

## AnthroSoftware inventory

Pinned DEV baseline: 39a4d24dcd118380d418c0d052acf8cb2215af6f (170 tracked blobs).
MAIN baseline: d6b2e70e21642076b62174a9d8738d49ac0e4018.
The taxonomy is provisional DEV, with 5 domains, 25 CLI app prototypes and
125 operations. The only required module dependency declarations at baseline
belong to command (assess, compare, work). See core/taxonomy.json, not a
second copy of the matrix. The developer CLI already constrains NDJSON inputs
and dispatches a fixed registry. Python 3.11+ is an existing development
dependency. The workstation ledger and recovery code are domain-specific, not
a general task authority. Existing CLI/component behavior is not replaced.

Mytho's optional integrated design and portfolio are in mytho/; original source
history remains in the standalone repository at ad646190b948c0ea04d8f4891adcab87a97ee91d.
No CSS, portfolio or browser dependency is introduced to headless operation.
ROSE's candidate-vocabulary connection remains proposed, not a required
runtime dependency. Commercial products remain independent; Mytho's manual
portfolio import is optional. No repository consolidation is necessary.
Organisational governance and cross-project membership remain with the
CommonWorks registry referenced in README.md; private project audit is held
there rather than copied into this public repository.

## Limitations

There is no top-level AnthroSoftware licence file at the pinned baseline.
Do not declare or change licensing terms without owner review. The branch API
reported MAIN unprotected and an empty ruleset list; local adapter denial is not
remote branch enforcement. A maintainer must separately approve and establish
server-side protections. External consumers of paths and unrecorded dependencies
have not been exhaustively verified. No paths are moved, deleted or renamed.
