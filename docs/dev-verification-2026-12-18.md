# AnthroSoftware DEV verification · 18 December 2026

Tested application revision `b4bcc0d19d73d6eb7437183570cd7714bc368ec9` with the expanded [browser test](../mytho/site/scripts/browser-portfolio.mjs) in this commit. The taxonomy blob remains `22b7c81180eeb57b7d121a39611f82474f2d6eff`. No application, dependency declaration, presentation asset or independent MythoSoftware repository changed.

## Results

| Check | Observed result |
| --- | --- |
| Taxonomy | 155 unique nodes, five domains, 25 application specifications and 125 operations. Dependency validation and all 25 static Mytho labels passed. |
| Streams | 250 input and output checks passed, plus adapter, framing and error cases. |
| CLI | All 125 example keys matched the taxonomy. Each launcher subprocess exited successfully with empty stderr and JSON equal to the in-process result. Boundary cases and deferred imports passed. |
| Focused suites | assess, compare, weigh, decide, review, choice integration, create, explore and inhabit passed. Tests included 190 layout and size combinations and 190 generated maps. |
| Packaging | Two independent builds matched. Clean extraction, a second 125-command replay and the five-domain route tests passed. |
| Shell | A two-record pipe produced two correct sums. Unknown command and invalid input returned 2 and 3 respectively. |
| Mytho | JavaScript syntax, structural validation, audit expansion, changelog filters, development navigation, six SVG geometries and horizontal overflow checks passed. |

Windows ZIP SHA-256 for the tested checkout (CRLF working tree) was `f8c118182056508479cb5e414fa5107f7bdccee796c815b831327d9223aba081`. Other checkout settings may produce different bytes.

## Browser evidence

Headless Chromium 141.0.7390.37 via Playwright 1.56.1, axe-core 4.11.0, local loopback HTTP server. Each row covers the changelog in dark mode and development in dark and light modes.

| CSS viewport | Visible labels by product, dark and light | axe violations across three scans | Page or request errors |
| --- | --- | --- | --- |
| 360 × 800 | 25/25 in each | 0 | 0 |
| 800 × 360 | 25/25 in each | 0 | 0 |
| 768 × 1024 | 25/25 in each | 0 | 0 |
| 1080 × 1920 | 25/25 in each | 0 | 0 |
| 1920 × 1080 | 25/25 in each | 0 | 0 |

The original suite passed but did not monitor resource errors. The added check exposed five distinct 404 paths during axe scans. axe re-fetches nested CSS imports by XHR relative to the document under /site/. The test now resolves those XHRs under /design/ only during a scan. Before scanning, the test independently requires successful native stylesheet responses for the design entry point and all five imports. It also checks computed colour scheme and compares each product's ordered labels with the taxonomy.

## Repeat from the repository root

Use Python 3.12.14, Node.js 24.22.3 and a POSIX shell. Install the browser packages locally in a disposable checkout.

```sh
set -eu
node --check app.js
python3 tests/portfolio.py --replay
python3 tests/taxonomy.py
sh tests/posix.sh
cd mytho/site
node --check src/app.js
node --check src/portfolio.js
node --check scripts/browser-portfolio.mjs
node scripts/validate-portfolio.mjs
npm install --no-save --package-lock=false playwright@1.56.1 axe-core@4.11.0
node node_modules/playwright/cli.js install chromium --only-shell
node scripts/browser-portfolio.mjs
```

The recorded run used Windows, Python UTF-8 mode and Git for Windows sh with a python3 wrapper for the same interpreter. Browser dependencies were installed with pnpm in a sibling directory. An unchanged copy of the test ran there with mytho/site as its working directory. On POSIX, taxonomy.py also invokes the shell check.

Replay checks launcher consistency. It shares implementation code with the reference call, so independent semantic coverage varies by operation. Automated axe results cover the listed states only. Other browser engines, physical devices, manual assistive technology use, native Linux and deployment were outside this run.
