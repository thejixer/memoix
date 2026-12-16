# Memoix Changelog

## [1.0.7] - 2026/12/16

### FIX

- Restore the native time picker in note and expense editors, including Android's clock-face selection. The dialog follows the device's time format and digits. Calendar date selection still follows the app language.

### REFACTOR

- Restore the native picker dependency and Expo plugin, remove the custom time picker and its translations, and document the picker behavior in the README.

## [1.0.6] - 2026/12/15

### ADD

- Add English and Persian language selection in Settings, with right-to-left layouts and localized interface text on Android and iOS.
- Add a shared localized Gregorian date and time picker, Persian number formatting, and Persian digit support for expense entry.
- Save the language preference in SQLite and restore it with backups, defaulting to English for older backups.
- Add JSON translation catalogs and language registration for future translations.

### REFACTOR

- Replace the native date picker dependency with the shared in-app picker and update text direction handling for journal entries and charts.
- Document language selection and translation setup in the README.

## [1.0.5] - 2026/12/13

### ADD

- Add a Text highlights switch under Settings > Preferences that hides the highlight menu and all highlight colors while keeping saved highlights.
- Add hair-space padding around highlighted text on memory cards.

### FIX

- Accept uppercase highlight colors so highlights are saved and shown, and custom highlight palettes can be saved.
- Stop highlights from spreading to text typed directly before or after them.
- Keep non-highlighted text in the editor in the theme color on Android by avoiding a transparent overlay color that Android treats as unset.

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
