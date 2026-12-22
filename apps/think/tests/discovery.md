# THINK-008 | Finding notes

Use **Find notes** or Ctrl/Command + K in a native reasoning map. Search is local to the open investigation. Up and Down change the highlighted result. Enter opens the focused card. Escape dismisses the native dialog. Click or tap a result to jump directly.

Type #study or #field-notes in note text. Combine multiple tags with words to require every condition. Tags match exactly, ignoring case. Search ranks titles before body matches, with accent folding, a single edit or transposition for terms of at least three characters, and ordered title abbreviations. The tag menu and orphan filter can narrow results further.

Select a note to explore the following modes.

- Related notes ranks shared tags, shared neighbours and overlapping words of four or more characters. It is a local heuristic and may surface common words.
- Unlinked mentions looks for the displayed title as a whole sequence of words in either direction. A link in either direction excludes that pair. Identical titles may produce ambiguous matches. Review the displayed ID suffix before linking.
- Neighbourhood follows both incoming and outgoing links for up to one, two or three hops. Only results are filtered, so an intermediate note may have a different tag. Highlight on map outlines the origin and marks matches with dashed borders. Clear neighbourhood removes markers.

No suggested relationship is saved automatically. Use the existing Link controls and Save locally. Tags remain in the original note text. Imported Canvas maps retain their existing editor.

Run node tests/discovery.mjs and node tests/reasoning.mjs for ranking and simulated controls. The Chromium test in tests/browser.mjs covers quick-open, tag search, highlighting and unlinked mentions. The combined patch targets PR #38 at 8a3bd49db945b9ebbb49a6fc7c8fd9f052e9d94b. The incremental patch expects THINK-007 on that same commit.

## THINK-009 browser checks

Run node tests/browser.mjs with the existing Playwright setup. The desktop flow covers editing, persistence, quick-open, backlinks and exploration. Touch-enabled Chromium uses 360 and 390 CSS pixel widths and landscape rotation. Tests use taps, direct field fills and Playwright selectOption. They do not exercise a physical keyboard, OS picker or Android hardware.

Search timings are milliseconds inside Chromium, excluding result rendering. Each synthetic catalogue has one link per note and ten equally sized tag groups. Each query gets five warmups and 40 timed searches with result assertions. The log records a single catalogue build time, median and nearest-rank p95. Report misses, tag-only and transposed-letter searches separately. Timing is diagnostic.
