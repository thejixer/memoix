# Memoix Changelog

## [1.0.4] - 2026/12/13

### FIX

- Keep Android text selection in the memory field so the highlight menu can apply highlights, by no longer hiding the native context menu.

## [1.0.3] - 2026/12/13

### FIX

- Reduce top and bottom padding on KPI cards by 2 and add a margin of 2 above and below each card.

## [1.0.2] - 2026/12/13

### ADD

- Add an Android selection menu with immediate highlight color swatches, Copy, and Highlight actions.
- Add Expo Clipboard for copying selected memory text.

### FIX

- Render Android highlight bands over the editable text while preserving readable text and native selection behavior.

## [1.0.1] - 2026/12/13

### ADD

- Add independent newest-first and oldest-first sorting to the main timeline and linked-memory lists, with pagination restarted safely when order changes.
- Add selectable text highlights to note and expense memories, including recoloring and removal, a Settings-managed readable color palette, rendering on memory cards, and SQLite backup/restore support.
- Add commit-time patch-version and changelog guidance to `AGENTS.md`.
