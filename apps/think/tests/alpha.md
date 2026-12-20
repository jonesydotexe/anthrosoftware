# Think alpha acceptance

Run node tests/browser.mjs using the Think demo workflow's pinned Playwright and Chromium. The existing workflow runs this automatically. Also run node tests/recovery.mjs and node --expose-gc tests/performance.mjs 1500 --check for storage and incident-edge assertions.

## Chromium timing targets

| Nodes | Edges | Import to two animation callbacks | Move p95 to two callbacks |
|---:|---:|---:|---:|
| 100 | 400 | 250 ms | 75 ms |
| 500 | 2000 | 750 ms | 100 ms |
| 1500 | 6000 | 2000 ms | 150 ms |

Use the same targets at 1440 and 390 CSS pixels wide, height 900. These provisional engineering budgets allow for frame waiting and larger SVG scenes. Each fresh page imports one synthetic grid after vocabulary load and alternates 30 Alt+Arrow moves. Log import duration, median and nearest-rank p95 in milliseconds. This measures elapsed time including two animation callbacks, excluding file reading and parsing. It cannot measure display latency or physical device behaviour.

Any timing miss generates a warning. Repeat a miss twice on equivalent runners and investigate if two of three runs miss before declaring alpha readiness. Keep timing advisory until runner variance is known. Incorrect movement, changed exports, runtime errors and failed keyboard or accessibility assertions fail the job.

Keyboard checks cover focus cycling, opening and leaving the editor, accessible names, selection and focus visibility with reduced motion and forced colours. Screen-reader and physical touch checks remain manual.
