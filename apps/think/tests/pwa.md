# THINK-012 | Offline candidate

THINK-013 integrates the offline shell and workspace restore tests.

## Try a local checkout

From apps/think run the following command with Python 3.

    python3 -m http.server 8120 --bind 127.0.0.1

Open http://127.0.0.1:8120/ using a separate browser profile. Use synthetic notes for acceptance. Opening index.html directly will not register a service worker. The first successful load needs the server. Wait for “Offline copy installed”. Install Think appears only if the browser offers an install prompt. Browser menu installation and availability vary. The loopback server works on its own device only.

Save a test note locally and download a private workspace backup. Close the tab, stop the server, reopen the same address and check the note, search and vocabulary. Save another change and reload. Reopen online at the same origin for updates. If an update waits, save open edits and close all Think windows before reopening. A new address, port or browser profile has separate browser storage. Use workspace backup and restore for transfer.

## Scope and maintenance

The worker caches only the 14 declared runtime assets under its own registration scope. Index navigation maps to the directory. Tests, arbitrary requests, user exports and workspace data are excluded. The worker does not write localStorage. Clearing site data or browser eviction can still remove local work. Save locally and keep independent backups. The integrity list detects inconsistent asset versions and does not authenticate a compromised host.

After editing runtime files run node tests/shell.mjs --write in apps/think and commit the generated sw.js together with the assets. Run node tests/offline.mjs for the shell check and simulated worker regressions. The existing tests/browser.mjs entry point now also checks a Chromium cold tab opening offline on a touch-emulated viewport. The offline check downloads a native backup, rejects a damaged copy, saves an empty workspace, restores the original and reopens a second offline tab. This tests a fresh tab in a retained browser context. OS installation and device restarts require separate verification.

Before release coordinate the Pages inventory with Infrastructure. In addition to the linked note modules, the staged Think directory must contain manifest.webmanifest, sw.js, offline.mjs, think-192.png and think-512.png. Keep tests excluded. Check the staged bytes with the worker, including the start directory response. No settings or deployment changes are included.
