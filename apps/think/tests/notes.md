# THINK-007 | Linked notes

In a reasoning map, choose **+ Note**. Type a first line for the title and use the rest for detail. The note ID is fixed. Select another note, then **Link** for a single outgoing reference or **Link both ways** for reciprocal references. A one-way reference is navigable from either end. **Unlink** removes one direction. Use **Save locally** to persist edits.

The note picker lists orphans first. Orphans have no incoming or outgoing links to other notes. Investigation structure and child questions do not count. Nested investigations keep separate collections. Imported Canvas files retain the original Canvas editor. The note controls are for native investigations.

Outgoing IDs are stored in the optional notes array on each investigation. Backlinks and orphan status are derived. Missing references, self-links, duplicate IDs and invalid note data use the existing protected recovery path. Deleting a note removes incident references and its saved position. Existing nested questions keep the original snapshot. Markdown archive filenames use stable IDs with branch prefixes for nested maps. Canvas export preserves the graph as nodes and edges. Reimporting a Canvas opens a Canvas, not a native note collection.

Run node tests/reasoning.mjs and node tests/recovery.mjs for simulated controls, persistence, corruption, and graph assertions. The Chromium flow in tests/browser.mjs also covers creation, linking, navigation, edit, reload and unlink.
