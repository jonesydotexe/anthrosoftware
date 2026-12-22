# EXPRESS-003 · Recall

Run `python3 demos/serve.py`, select Recall and open its local workspace.
Replace the example with one fragment per line. The first vertical bar
separates the trimmed ID from text. One space after the bar is optional.
Duplicate IDs are rejected. Keep your originals. The tab has no autosave.
The private runner accepts up to 32 KiB of encoded request data.

## Express ownership

Each CLI pair accepts a collection mapping nonblank IDs to strings and a
nonblank string cue. The result contains matches and references in lexical
ID order. No hit gives two empty lists. Source navigation follows input
order and can show adjacent fragments outside the match set.

| CLI pair | Responsibility | Boundary |
|---|---|---|
| recall remember | Case-folded substring with optional typo matching | No relevance ranking |
| recall recognise | Whole case-folded text | No fuzzy identity |
| recall retrieve | Case-sensitive ID | No persistent object management |
| recall reconstruct | Join prefix hits with spaces and retain all IDs | No synthesis or inference |
| recall recount | Label each prefix hit with its ID | No audience formatting |

Only remember also accepts a structured cue. For example, run

```sh
printf '%s\n' '{"cue":{"text":"sutdio","fuzzy":true},"collection":{"a":"Studio session"}}' | python3 anthro recall remember
```

A single alphanumeric word of three or more characters may differ from a
source word by one substitution, insertion, deletion or adjacent swap.
The original substring rule still applies. This follows the typo rule in
Think PR #40 without depending on its unpublished browser module. Shared
matching policy remains a question for Infrastructure. Act owns durable
storage and Know owns verification. No external services are used.

## Acceptance and issue register

Run `python3 tests/portfolio.py`, `python3 demos/test_demo.py` and
`python3 demos/browser_test.py` with Playwright Chromium installed.
The initial top-level fuzzy option failed stream validation. The structured
cue resolves that failure without changing taxonomy or weakening validation.
Physical touch and screen-reader checks remain open.

Recall and Speak have local graphical workflows at M2. Plan and Learn
remain M2 CLI workflows. Think remains M2 pending separate acceptance.
Next are Plan, Learn, cross-application contract checks, Think integration,
accessibility and recovery checks, then a maturity review.
