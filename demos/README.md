# Interactive demos

Open `/demos/` on the staged Pages site. The first demo loads about 12 MB of runtime files before compression. Look for **Python ready · in browser**. The site runs the same 25 Python prototypes on your device. No installation or account is required.

- In Weigh, adjust Speed and watch the rankings change. Send the ranking to Decide, mark a ride unavailable and review the choice against an outcome.
- **Try another** switches between examples. **Reset demo** restores the default controls. **Save run** downloads your inputs and results as JSON.
- **Inspect CLI inputs and results** shows the individual commands. The separate **All operations · JSON editor** includes all 125 registered operations.
- Use Ctrl+K to search. Share a demo with a link such as `/demos/#explore` or `/demos/#plan`. Links identify the app and omit your inputs.
- **Choice · decision workflow** compares suppliers. Think also links to its [standalone browser app](../apps/think/) with a separate storage policy.
- When **Demos available offline** appears, the browser has cached the application and runtime for this site. This requires service workers and storage on HTTPS or localhost. Clearing site data removes the cache. Other linked projects require their own connectivity.

## How it works

The Pages build packages the reviewed Python modules, launcher and taxonomy from the same Git commit. It verifies the pinned Pyodide archive before copying five runtime assets to the site. See [runtime notices](runtime-notices.md). The service worker checks asset hashes before activating a new cache. It caches only the demo files and taxonomy. Inputs stay in the browser.

The Web Worker invokes the launcher's registered handler through the original stream validator. It receives JSON as data. The browser does not start a shell, contact a Python API or execute user-supplied code. Desk models sessions and files in memory.

## Development

To reproduce Pages from the repository root with Git, Node.js and Python 3.11+, use a fresh output directory. The build stages committed files from HEAD. Set `PYODIDE_TGZ` to an existing copy of the pinned npm archive to build without downloading it.

```sh
python3 scripts/pages.py ../pages-preview
python3 -m http.server 8176 --bind 127.0.0.1 --directory ../pages-preview
```

Open [the static preview](http://127.0.0.1:8176/demos/). Serving the raw checkout skips generation of the runtime and engine bundle.

For native CLI development, `python3 demos/serve.py` starts the private loopback runner on port 8174. It supports the same controls and JSON editor. Keep that server private. Stop it with Ctrl+C.

## Verification

With the Playwright and Chromium versions from the demo acceptance workflow installed, run `python3 demos/browser_test.py`. It stages Pages under a project prefix, compares one registered example per operation against a fresh native CLI process, tests offline reload, checks all 25 interactive examples and repeats UI checks on the private runner. The committed example inputs must match `python3 tests/portfolio.py --examples`. Use `python3 demos/test_demo.py` for the native HTTP interface and access checks.
