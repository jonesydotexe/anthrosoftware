# EXPRESS-005 · Learn

Run `python3 demos/serve.py`, select Learn and open the workspace.
Use the Spanish examples or add cards. Answers are checked after trimming
and case folding. Accents matter. The review date defaults to the local
calendar date when the page opens. Check it before recording a review.

## Contract

Express owns general practice. The workspace uses the existing Python
Learn engine via the private loopback runner. Supply criteria containing
a prompt, answer and optional hint. The editor accepts single-line fields
up to 500 characters. Each card has an independent review log.

| CLI pair | Effect | Exclusion |
|---|---|---|
| learn read | Show prompt and clear response | No answer or schedule change |
| learn study | Show answer and optional hint | No recorded credit |
| learn practise | Check a dated response | No review entry |
| learn apply | Check and record a dated response | No competency award |
| learn master | Record and report a three-success practice milestone | No CELS certification |

Choose one recording action per attempt. Both append to the log.
Correct due attempts advance through 1, 3, 7, 14, 30, 60 and 120 days,
then repeat 120. Early correct attempts keep the due date. Errors reset
the streak and reschedule for tomorrow. The editor rejects recording
before the latest entry. It passes the last due date and streak back as
review_history. No curriculum, learner profile or CELS progression is
read or updated. Future CELS adapters must keep those responsibilities
with CELS and exchange only explicitly selected exercise data.

## Data handling

The tab keeps cards in memory. Before leaving, download the deck. Version 1
JSON contains criteria and dated results (correct, streak and due), including
answer keys but excluding typed responses. Keep files private. Restore checks
UTF-8, shape, calendar dates, order and field ranges before asking to replace
the deck. It does not authenticate historical results. Only restore files
you trust. There is no automatic save, cloud sync or cross-tab coordination.

## Register

All five Express apps remain M2. Dedicated local workspaces now exist across
the stack. Next is cross-application contract testing. Keep shared runner
changes coordinated with Infrastructure. Physical touch, screen reader
acceptance and durable recovery remain open. A busy runner leaves the review
log untouched. Invalid files and cancelled replacements retain the deck.

Run python3 tests/portfolio.py for interval and boundary checks, and
python3 demos/browser_test.py with Playwright Chromium for practice,
leap day, early review, errors, export and restore.
