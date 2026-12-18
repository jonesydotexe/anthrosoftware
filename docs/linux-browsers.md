# Native Linux and Mytho browser verification

18 December 2026 · AnthroSoftware dev · [tested commit 00298fc](https://github.com/jonesydotexe/anthrosoftware/commit/00298fc7e872a9a061fe9240387b802d482861c3) · [Validate run 50320515559](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50320515559)

## Native Linux

The [CLI job](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50320515559/job/155221846901) ran directly on a GitHub-hosted Ubuntu 26.04.1 x86_64 runner with Linux 7.0.0-1021-aws and Python 3.14.4.

- All 125 commands replayed through the launcher. The suite checked exit status, stderr and JSON against the in-process implementation. This checks consistency. Independent expected-result tests vary by operation.
- All 155 unique nodes, 25 specifications, dependency checks and 25 portfolio labels passed. The taxonomy remains Git blob `22b7c81180eeb57b7d121a39611f82474f2d6eff`.
- All 250 stream checks passed along with boundary, integration and deferred import tests. The native POSIX launcher passed the two-record pipe and exit-code checks.
- Two builds matched. Clean extraction, another 125-command replay and the five-domain workflow passed. ZIP SHA-256 `f8c118182056508479cb5e414fa5107f7bdccee796c815b831327d9223aba081` matches the [Windows result](dev-verification-2026-12-18.md).

From the repository root on Linux, run the following. The taxonomy suite invokes the shell and package checks.

```sh
set -eu
uname -srmo
python3 --version
python3 tests/portfolio.py --replay
python3 tests/taxonomy.py
```

## Integrated Mytho portfolio

Each headless engine ran on Ubuntu 24.04 with Node.js 24.22.3, Playwright 1.56.1 and axe-core 4.11.0. The links lead to the individual job logs.

| Engine | Viewports passed | axe scans | Reported violations |
| --- | ---: | ---: | ---: |
| [Firefox 142.0.1](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50320515559/job/155221846837) | 5/5 | 15 | 0 |
| [WebKit 26.0](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50320515559/job/155221846549) | 5/5 | 15 | 0 |
| [Chromium 141.0.7390.37](https://github.com/jonesydotexe/anthrosoftware/actions/runs/50320515559/job/155221846801) | 5/5 | 15 | 0 |

All engines passed 360 × 800, 800 × 360, 768 × 1024, 1080 × 1920 and 1920 × 1080 CSS pixels. Each viewport completed three scans covering the changelog and the development matrix in dark and light modes. The suite also checks native stylesheet responses before axe, page and request errors, audit expansion, filters, navigation, SVG geometry, horizontal overflow and the visibility and ordering of all 25 labels in both themes. The existing axe-only XHR correction remains scoped to scans.

The [workflow](../.github/workflows/validate.yml) runs on pushes and pull requests. Its browser jobs run independently so an engine failure leaves the others running. See [local reproduction instructions](../mytho/readme.md#preview-and-verify). The default engine remains Chromium.

No application or asset failures surfaced. Playwright WebKit exercises the engine. Safari on Apple hardware, physical devices and manual assistive technology testing remain outside this evidence.
