# Think engine recovery audit

Status: recovered locally; audit complete for the Node test suite; not merged into the live site.

## Recovered source artifacts

The following previously produced archives were present in the active working files and were inspected rather than recreated:

- `rose-engine.zip`: ROSE engine and vocabulary.
- `complete-engine.zip`: ROSE plus deterministic complete suggestions.
- `rcca-engine.zip`: ROSE, complete, and RCCA classifier.
- `think-release.zip`: latest integrated browser release candidate, including contextual suggestions and browser regression tests.

The integrated candidate was extracted to an isolated audit directory. Its archive SHA-256 is:

```
0033a536765c563973a6f7dd30ab4ddc075e22604571bc20d68f1005ecb3a588  think-release.zip
```

The recovered vocabulary file matches the separately recovered reconciliation candidate byte-for-byte:

```
83cdbee0c3c48320731876477a9014feb3690279c05bc34aea38348992f596d3  core/rose/vocabulary.json
```

## Recovered implementation

- `core/rose/index.mjs`: immutable lexical data access by rank, ID, lookup, prefix, stage, and sector.
- `core/rose/vocabulary.json`: 1,042 lexical entries and 20 registered operators.
- `core/rose/rcca.mjs`: 12-class RCCA classification and canonical colour map.
- `core/complete/index.mjs`: deterministic suggestions, explicit semantic pointers, stage/sector filtering.
- `core/complete/context.mjs`: contextual compatibility and scoring rules.
- `tests/rose.mjs`, `tests/rcca.mjs`, `tests/complete.mjs`: engine assertions.
- `tests/browser.mjs`: browser regression coverage for contextual suggestions, selection, local persistence, and export.

## Verification

Executed with Node v22.16.0:

- `node tests/rose.mjs` — passed.
- `node tests/rcca.mjs` — passed.
- `node tests/complete.mjs` — passed.
- `node --check app.mjs` — passed.

The Playwright browser test was not run locally because `@playwright/test` is not installed in this environment. The release candidate includes a GitHub Actions workflow that installs Playwright and runs the browser suite; that workflow still needs to run on the recovery branch.

A static scan of the recovered JavaScript found no use of `child_process`, `eval`, `new Function`, `innerHTML`, or `document.write`.

## Provenance and data caveat

The vocabulary identifies itself as version `u1024-audit-01`. Its embedded reconciliation metadata reports status `candidate`, 279 unidentified source records, and two source-file hashes. It records a policy of preserving lexical records, ranks, IDs, and classifications while copying the operator registry and policy. This is useful provenance, but it is not proof that the reconciliation is final. Preserve the candidate status and do not silently promote it to canonical/final.

## POSIX and suckless assessment

The recovered lexical and suggestion modules do not invoke a shell, execute commands, or depend on Linux-specific system interfaces. They are ECMAScript modules intended for a modern browser and Node.js test execution. The browser UI uses standard web-platform APIs.

This is not yet a POSIX-native command-line application. Node.js 22 is a runtime/test dependency, and the browser prototype depends on a browser. Keep the web UI as an optional front end; any native/system-facing application layer must be designed separately against `docs/engineering-standards.md`. Do not claim POSIX compliance for the current browser prototype.

## Integration decision

Keep the recovered source isolated until the browser workflow passes. Do not merge the old `feature/think` branch: it contains no unique commits and does not contain these recovered files. The recovery branch is the review location for this candidate.


## Recheck — 10 December 2026

The integrated archive was re-materialised from the Library and re-extracted into a clean audit directory. The recovered engine tests were run again with Node v22.16.0:

- ROSE assertions — passed.
- RCCA assertions — passed.
- complete/context assertions — passed.
- `node --check app.mjs` — passed.
- Vocabulary SHA-256 remains `83cdbee0c3c48320731876477a9014feb3690279c05bc34aea38348992f596d3`.

The browser test remains unverified locally: Playwright is not installed in the available runtime. The workflow in the archive has not run from this branch because the implementation files have not yet been imported into the repository.

## Repository import status

This branch currently contains the audit document only. The recovered implementation remains in the Library archive, not in GitHub. Do not describe the engine as committed, deployed, or running on the live Pages site.

The next repository operation is to transfer the exact recovered source tree, including the 615 KB vocabulary file, into this branch; then run the archived Node and Playwright workflow in GitHub Actions. Keep the vocabulary byte-for-byte unchanged and retain its candidate status. Only after those checks pass should a pull request be considered.

## POSIX-first follow-on

The current browser prototype remains an optional frontend, not the POSIX implementation. After source recovery and browser validation, design a separate CLI boundary around the engine. Keep core data and deterministic lexical operations independent of browser APIs; define text input/output contracts; then add POSIX shell integration and portability tests. Do not claim POSIX compliance until the native-facing layer is implemented and tested.


## Safe import layout

The archive contains its own `index.html`, `app.mjs`, `style.css`, and `.github/workflows/think.yml`. Do not extract it over the repository root: that would overwrite the existing Anthrosoftware Pages entry point and stylesheet.

Import the application under `apps/think/`, preserving its internal relative paths:

- `apps/think/index.html`
- `apps/think/app.mjs`
- `apps/think/style.css`
- `apps/think/core/...`
- `apps/think/tests/...`
- `apps/think/playwright.config.mjs`

Place the validation workflow at the repository root as `.github/workflows/think.yml`, and change its Node test and Playwright commands to run from `apps/think` (or set that directory as the working directory). This keeps the main Pages site intact while making the prototype available at `/anthrosoftware/apps/think/`.
