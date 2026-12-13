### Highlight selected text in memories

- **Priority:** Untriaged
- **Status:** Open
- **Date added:** 2026-12-13
- **Date resolved:** —

People should be able to select a word or phrase while creating or editing a memory, apply a highlight, and choose its color. The color choices should come from a manageable preset palette, with a way to add and remove colors similar to Trello labels. This feature is not implemented yet.

**Suggested direction:** Add a selection action to the memory editor for both new and existing memories, with controls to apply, recolor, and remove a highlight. Store highlights as durable annotations tied to the memory text rather than relying only on raw character offsets; update annotation ranges as edits shift text, and remove or re-anchor annotations when their selected text is changed or deleted. Render the annotations in the editor and memory cards, and define what happens to existing highlights when a palette color is removed.

**References:** `mobile/src/components/MemoryEditor.tsx`, `mobile/src/components/EntityInput.tsx`, `mobile/src/components/MemoryCard.tsx`, `mobile/src/database.ts`.
