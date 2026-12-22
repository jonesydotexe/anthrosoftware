# EXPRESS-008 · Workspace acceptance

## Findings and decisions

Keyboard focus fell back to the document body when the runner became
unavailable in Recall, Speak and Learn. Plan moved focus to its status
message and required navigating back to calculate. The shared local helper
now restores the invoking control after failure unless focus moved elsewhere.
On success Speak still opens the draft, Recall and Plan move to results,
and Learn preserves the current control. This helper has no persistence.

The DEV showcase additions and Express registered routes at the same spot.
The reconciled drafts retain both route sets. Dedicated editors require
the loopback runner. The staged browser demos use Pyodide independently.
Their offline reload test does not establish standalone editor support.

| Workspace | Verified behaviour | Remaining limit |
|---|---|---|
| Recall | Cue survives interruption and search can retry | Tab-only sources |
| Speak | Input survives interruption, existing draft survives rejection | Text and JSON export only |
| Plan | Task edits survive interruption, stale exports are disabled | JSON export only |
| Learn | Retry records one review, cancelled or invalid restore preserves the deck | Manual deck files |
| Think candidate 0e745b9f | Cold offline tab, edits, damaged backup rejection and restore | Retained browser profile required |

## Reproduction and scope

Run python3 demos/browser_test.py with the repository Playwright setup.
The Express checks use Chromium offline mode, Enter, visible controls,
forced colours and reduced motion at 320 × 720 and 844 × 390. The local
runner remains installed. Reconnect before retrying. No real contact or
learner data is required. Run the Think branch's own browser suite separately
for service worker, storage exhaustion and workspace recovery.

Supplemental local axe-core 4.11.0 scans of the initial and one exercised
state per app at 320 CSS pixels returned no violations. These scans used
the combined candidate with Think. They cannot establish conformance.
Physical Android installation, device restart, screen reader behaviour and
manual visual review of forced colours remain open. No maturity promotion.
