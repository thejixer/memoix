### Highlight selected text in memories

- **Priority:** Untriaged
- **Status:** Resolved
- **Date added:** 2026-12-13
- **Date resolved:** 2026-12-13

People can select text while creating or editing a note or expense, apply a highlight, and choose its color. Multiple highlights can use different colors. Highlights appear on memory cards and are stored with their memory in SQLite backups.

**Implemented:** The editor supports applying, recoloring, and removing selected ranges. New text typed inside a highlighted range inherits its color; changed text loses its mark while untouched ranges are preserved. Highlight colors are managed in Settings, and removing a palette color leaves existing highlights unchanged. Android uses a custom in-editor selection menu with color swatches, Copy, and Highlight; highlight bands render as a transparent-text overlay over the native editable field. Verify selection handles, band alignment, menu placement, and copying on a physical Android device.

**References:** `mobile/src/components/MemoryEditor.tsx`, `mobile/src/components/EntityInput.tsx`, `mobile/src/components/MemoryCard.tsx`, `mobile/src/database.ts`.

### Floating-point precision for extremely large expense amounts

- **Priority:** Low
- **Status:** wontfix
- **Date added:** 2026-12-19

SQLite stores expense amounts as `REAL`, so extremely large amounts near the editor's 15-digit integer limit may not preserve cents exactly. This is permanently ignored: amounts in that range are not realistic expenses for Memoix users, and values such as `9000000000.99` retain cent-level precision in practice.

**References:** `mobile/src/components/MemoryEditor.tsx`, `mobile/src/database.ts`.

### Add a Places section

- **Priority:** Untriaged
- **Status:** needs-triage
- **Date added:** 2026-12-28

Memoix already links and filters memories by `&place` markers. Add a dedicated section for browsing places and viewing their linked memories. Once place pages exist, tapping a place badge on a memory card should open the corresponding page. Until then, place badges remain informational.

[Track the Places issue](.scratch/places/issues/01-places-section.md)
