# think — map-first reasoning prototype

Optional browser frontend; it does not replace the repository's Python CLI `think` operations. Start at repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/apps/think/`. Modern web browser required; no external runtime packages, network calls (apart from local static files), telemetry or AI services. Local storage is browser-origin scoped and optional. Export work before clearing it. Imported Canvas file/link references and group-background paths are retained, not fetched or automatically materialised. Import retains generic node types rather than reconstructing typed reasoning from arbitrary Canvas files. External Obsidian/Vimwiki edits are not synchronised automatically.

## Data provenance and boundaries

ROSE data is the original recovered candidate vocabulary, 1,042 records and 20 operators; SHA-256 `83cdbee0c3c48320731876477a9014feb3690279c05bc34aea38348992f596d3`. See `docs/think-recovery-audit.md` for reconciliation caveats. Candidate status is unchanged; do not promote to canonical. The recovered ROSE/RCCA/complete modules are unchanged. ROSE suggestions are optional lexical rules, not reasoning validation.

The app creates recursive investigations, maps editable nodes to 5W1H fields and reasoning records, supports drag and keyboard positioning, saves coordinates locally and exports Markdown and JSON Canvas. Unknown imported file contents are not fabricated. Combined Canvas views translate nested maps to separate regions, while individual maps preserve exact coordinates.

## Verification and compatibility

Node 22+ (CI uses 24), Python 3 and a modern browser, on Linux/macOS/Windows with these runtimes; BSD and Safari are not yet tested for this frontend. Browser UI does not claim POSIX compliance. Existing CLI implementation and stream contract are unchanged. Browser dependency Playwright is test-only, pinned to match the repository's tooling. No licence is newly asserted for existing project data.

```sh
cd apps/think
node --check app.mjs
node tests/rose.mjs
node tests/rcca.mjs
node tests/complete.mjs
node tests/reasoning.mjs
npm install --no-save --package-lock=false --ignore-scripts playwright@1.56.1
./node_modules/.bin/playwright install chromium
node tests/browser.mjs
```

The reasoning harness simulates DOM inputs and checks editing, navigation, positions, imports, exports and invalid inputs, not rendering. Browser acceptance is separate and must pass before promotion. Test exports are not uploaded. To uninstall, remove only the optional application directory and associated workflow after approval; clear the app's local storage key only if saved work is no longer needed.
