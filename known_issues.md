### Highlight selected text in memories

- **Priority:** Untriaged
- **Status:** Resolved
- **Date added:** 2026-12-13
- **Date resolved:** 2026-12-13

People can select text while creating or editing a note or expense, apply a highlight, and choose its color. Multiple highlights can use different colors. Highlights appear on memory cards and are stored with their memory in SQLite backups.

**Implemented:** The editor supports applying, recoloring, and removing selected ranges. New text typed inside a highlighted range inherits its color; changed text loses its mark while untouched ranges are preserved. Highlight colors are managed in Settings, and removing a palette color leaves existing highlights unchanged. The editor uses a styled text overlay behind the native input; cross-platform text alignment and selection behavior should be checked during device verification.

**References:** `mobile/src/components/MemoryEditor.tsx`, `mobile/src/components/EntityInput.tsx`, `mobile/src/components/MemoryCard.tsx`, `mobile/src/database.ts`.
