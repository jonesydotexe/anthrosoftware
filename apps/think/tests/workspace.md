# THINK-010 | Native workspace portability

Apply this patch to Think PR #40 at de5368161c487fabf8c7b0429bf5d6fb8b116e89.

**Back up workspace** downloads the current investigation tree, including unsaved edits, notes, outgoing links, nested investigations, imported Canvas metadata and saved layout positions. Tags are embedded in the text. Backlinks are derived on opening. The file is unencrypted and may contain private notes. It excludes other browser storage, prior recovery snapshots, transient selections, zoom, and the contents of external references.

**Restore workspace** accepts a native JSON file up to 16 MiB. Validate and preview counts before confirming. A raw version 1 local save is accepted without a checksum, and the next export wraps it as version 2. A missing branches list becomes an empty list. The existing browser storage schema and key remain version 1. Unsupported versions and invalid trees are rejected. The CRC32 over the serialised tree detects accidental corruption. It does not authenticate a file. Use trusted backups.

Restore stages a replacement in memory. **Undo restore** returns to the previous in-memory tree, including unsaved edits. Only one undo is retained. Back up important work before restoring. Closing or reloading loses in-memory edits. **Save locally** asks for confirmation before replacing the previous save and ending undo. Quota failures and detected concurrent changes leave undo available. The existing protected-save recovery procedure still applies if the original browser record was unreadable.

Run node tests/recovery.mjs for simulated download, import, cancellation, migration and failure cases. Run node tests/browser.mjs with the repository's Chromium setup for the real download, file selection, undo and reload flow.

THINK-011 adds touch-emulated Chromium coverage at 360 and 390 CSS pixels with rotation. The tests use taps and real browser downloads with Playwright file chooser injection. They cover unsaved edits, checksum damage, cancelled restore and save, undo, and a full saved-tree comparison after reload. Android storage pickers and physical hardware require separate verification.
