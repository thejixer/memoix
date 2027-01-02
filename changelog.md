# Memoix Changelog

## [1.0.38] - 2027/01/02

### ADD

- Add a themed analogue clock and numeric keyboard for memo and expense times and Health sync schedules. Support all four themes, screen reader adjustments, reduced motion and haptic feedback.
- Match the device’s 12- or 24-hour setting in the picker and its field. Use English, Persian or German labels and accept Persian and Latin digits. Document selection and confirmation in the README.

### FIX

- Reject skipped local times and preserve the original clock offset when editing a repeated hour.

### REFACTOR

- Replace the native time picker dependency and Expo plugin with a shared React Native dialog. Use Expo Localization for the device clock setting and Expo Haptics for dial feedback.

### TEST

- Cover both hour rings, minute precision, keyboard validation, accessible adjustments, date preservation and daylight-saving transitions.

## [1.0.37] - 2027/01/02

### ADD

- Show the latest Health sync result, details by date and metric, and a shortcut to the tagged memories. Add an entry preview and permission controls in English, Persian and German.
- Run a manual import when Health sync is enabled. Document the updated controls, permissions, backup contents and merge behavior in the README.

### FIX

- Keep positive activity totals when Health Connect omits source information. Import available readings even when another metric fails, access is partial or one date has a conflict.
- Distinguish empty checks from successful imports. Refresh visible memory lists after sync and keep manual sync available without background access.
- Preserve handwritten metric notes and guard against saving stale drafts. Save each day's entry and links together and roll back interrupted tag changes.

### REFACTOR

- Share section headers and dialogs across Settings. Keep the Health sync switch visible and group metric controls with their schedules.
- Separate foreground scheduling and Settings state from the screen components. Reuse existing memory and settings operations inside SQLite transactions.

### TEST

- Exercise Health Connect reads with a simulated Android bridge and real in-memory SQLite, including late data, repeated sync, partial access, interrupted writes and older settings.

## [1.0.36] - 2027/01/02

### ADD

- Add optional Android Health Connect sync for daily sleep, naps, steps and distance, with an editable memory tag, metric switches, schedules and manual sync.
- Preserve user text and highlights on unchanged text when updating health memories. Keep settings and sync status in existing SQLite storage and include them in backups.
- Add localized health settings and privacy information, native Android configuration and date and merge tests.

## [1.0.35] - 2026/12/30

### ADD

- Link the README to a project overview covering journal entries, spending analytics, search limits and backups.

### FIX

- Apply theme changes immediately in Memoix and wait until the app is offscreen to switch the Android launcher icon. Only the last selection takes effect.
- Keep the selected day and today's outline circular in every theme, including Legacy. Use contrasting numbers and preserve their color during taps.
- Update the README with the new icon timing and date picker appearance.

## [1.0.34] - 2026/12/30

### ADD

- Redesign the shared date picker and month/year controls across all four themes. Outline today, fill the selected date and show both indicators when they coincide.
- Add a Today shortcut that preserves the entry time and waits for Save. Update the English, Persian and German labels and document the picker in the README.

### FIX

- Keep the arrows and Save button stationary while browsing months by reserving six calendar rows. Let the grid scroll on small screens.

### TEST

- Cover both calendars, every week start, year boundaries, today and selection indicators, and time preservation.

## [1.0.33] - 2026/12/30

### ADD

- Replace the MX logo with a journal and an M-shaped bookmark. Match the Android launcher, in-app splash and app lock artwork to Dark, Light, Legacy and Pink.
- Include a monochrome Android icon, update the default app icon and favicon, and document the launcher behavior with a visual preview.

### FIX

- Include the icon switcher in Android builds and keep a launcher entry enabled while changing themes. Supply fallback icons for Android 7.

## [1.0.32] - 2026/12/29

### ADD

- Browse places in Library, search by marker or display name, and sort by usage or name. Library remembers the selected order.
- Open a place from Library or a memory badge to see linked memories, related people and tags. Edit the display name and description without changing the marker or memory text.
- Show place names in marker suggestions and preserve place details in backups. Upgrade existing databases and older backups with blank place details.
- Document Places in the README and add English, Persian and German labels.

### REFACTOR

- Share Library chips, profile navigation and linked-memory queries across the supported profiles.

### TEST

- Cover place searches, colors, profile names, badge navigation and hiding the current place on its own profile.

## [1.0.31] - 2026/12/29

### FIX

- Keep the Library tabs and search field below the status bar while scrolling.

## [1.0.30] - 2026/12/29

### ADD

- Share the sticky date selector and bottom sheet between Memories and Spend. Spend opens on This week and now also offers Today, This year and All time.
- Preview a date range in the sheet before tapping Apply, or dismiss it to keep the current range and selected chart day.

### REFACTOR

- Remove Spend’s inline date fields and their unused translations. Document the shared date controls in the README.

## [1.0.29] - 2026/12/29

### FIX

- Match the Library search field to the height of the tabs, add space between them, and replace the floating label with a placeholder.

### REFACTOR

- Share the search field between Memories and Library and remove the unused floating input.

## [1.0.28] - 2026/12/29

### ADD

- Redesign Library with People, Tags and a Places placeholder, searchable lists, and independently saved sorting preferences.
- Add a bookshelf navigation icon, personalized avatars, and consistent entity colors across Library, Memories and profiles.

### TEST

- Cover Library search normalization, sorting and theme colors.

## [1.0.27] - 2026/12/29

### ADD

- Show the timeline’s memory count and Newest/Oldest arrow control on person and tag profiles.

### REFACTOR

- Share the count and sort header across the timeline and profile memory lists.

## [1.0.26] - 2026/12/28

### ADD

- Redesign Memories with a compact header, date presets, open-ended custom ranges, removable marker filters, and shortcuts above the search keyboard. Link upcoming birthdays to profiles.
- Group interval statistics and make the activity heatmap scrollable and expandable. Select a day, open its memories, and return to the previous filters and chart position.
- Update the README and the English, German, and Persian text for the new controls.

### FIX

- Align weekday labels with heatmap rows for every week start. Move sorting beside the memory count and keep results visible while reordering.

### REFACTOR

- Share fullscreen chart controls with Spend and keyboard visibility tracking with profile forms.

### TEST

- Cover marker filters, date presets, weekday alignment, leap years, and day navigation in the timeline test suite.

## [1.0.25] - 2026/12/28

### ADD

- Redesign person and tag profiles with compact headers, expandable personal details, and links between related profiles.
- Refresh shared memory cards with timestamps, separate expense amounts, expandable text, and tappable person and tag badges. Hide badges for active filters and the current profile.
- Add dedicated profile forms with avatar removal, rename notices, and discard protection. Track future Places browsing in the issue tracker.

### REFACTOR

- Share memory list loading and refresh logic across the timeline and profiles. Refresh related chips and preserve browsing state where possible.

### TEST

- Add tests for badge exclusions, marker normalization, and localized profile text.

## [1.0.24] - 2026/12/27

### ADD

- Give memos and expenses a larger writing area with editable date and time above the text. Keep Save at the bottom, beside the marker shortcuts while typing.
- Show matching tags, people, and places in a scrollable row. Update the README and remove redundant editor text in English, German, and Persian.

### FIX

- Reconnect the keyboard shortcuts so tapping a marker inserts it at the cursor or replaces selected text.
- Match the editor’s font size, line spacing, and padding when displaying highlights on wrapped text.

## [1.0.23] - 2026/12/27

### ADD

- Redesign the shared memo and expense editor with themed controls, a prominent expense amount, and a Details panel. Preserve drafts when switching types and confirm before discarding changes.

### FIX

- Dock the tag, person, and place shortcuts above the keyboard while writing, including when switching entry types or reopening the keyboard.

## [1.0.22] - 2026/12/27

### ADD

- Redesign Settings with section icons, summaries for closed sections, and miniature theme previews with a checkmark on the selected theme. Document the layout in the README.
- Refresh the pickers, enlarge highlight color controls, and simplify Settings text in English, German, and Persian.

### FIX

- Give Spend’s date filters two rows on narrow screens or with larger text so the full “This Week” and “This Month” labels fit.

## [1.0.21] - 2026/12/27

### ADD

- Redesign Spend around the range total, daily statistics, and an interactive chart. Add week, month, and rolling 30-day presets alongside custom dates.
- Select today when available, inspect highs and lows by tapping their dates, and drag or step through the chart to see daily expenses with amounts and times.
- Switch between tag and person combinations and expand the top five results to show up to 20. Update English, German, and Persian text and document the new controls in the README.

### REFACTOR

- Load daily expenses separately so selecting a day leaves range statistics and rankings intact.
- Include the app version in Android artifact names and skip release bookkeeping for chore and docs commits.

### TEST

- Cover Gregorian and Shamsi presets, daily statistics, selection defaults, tied extremes, and chart touch positions.

## [1.0.20] - 2026/12/27

### FIX

- Place compact expense chart toggles beside the title and shorten the deviation label to STDV Band.

## [1.0.19] - 2026/12/27

### ADD

- Add independent mean, median, and standard deviation band guides to the expense chart.
- Add a fullscreen expense chart with day selection and manual portrait and landscape switching.

## [1.0.18] - 2026/12/21

### ADD

- Add agent workflow documentation and research notes on backup encryption and Moon+ Reader highlights.

### FIX

- Preserve encoded characters in memory-editor deep links by reading the raw URL.
- Enlarge date picker month navigation targets and correct Persian heatmap year arrows.

## [1.0.17] - 2026/12/20

### ADD

- Add an integration guide for sending text from other apps to Memoix and clarify the URL encoding example.
- Track repository documentation by removing `docs/` from the ignore rules.

### FIX

- Avoid resetting memory editor state when route parameters change.

## [1.0.16] - 2026/12/20

### ADD

- Support `memoix://memory-editor?text=...` deep links to open a focused create-memory draft with supplied text, and document integration for other projects.

## [1.0.15] - 2026/12/19

### ADD

- Add German language support with a localized settings picker and German date, number, and expense amount formatting.

### FIX

- Prevent focused Legacy floating text inputs from using glow elevation on Android, which could interfere with opening the keyboard.

## [1.0.14] - 2026/12/19

### FIX

- Make Legacy theme controls, cards, menus, swatches, and charts square while retaining rounded people photos and navigation icons.

## [1.0.13] - 2026/12/19

### FIX

- Show plain memory text in green in the Legacy theme while preserving selected highlight colors.
- Avoid applying the terminal glow elevation to the plain memory input, which could dismiss the keyboard when focused.

## [1.0.12] - 2026/12/19

### FIX

- Keep the person description field visible while the keyboard is open.
- Restore the Legacy theme's black terminal styling with vivid green accents, square controls, and subtle glow across shared UI, popups, and analytics.

## [1.0.11] - 2026/12/19

### FIX

- Reset Spend's date range to the current week whenever the screen is opened, using the configured first day of the week.
- Keep text highlight controls together and hide the color palette when text highlighting is disabled.
- Show the app version below Contact in Settings > About and translate the contact label in Persian.

## [1.0.10] - 2026/12/19

### ADD

- Show the current app version in Settings > About, in English and Persian.

### REFACTOR

- Document that the About screen reads the version from Expo app config and keep the README current.

## [1.0.9] - 2026/12/16

### REFACTOR

- Move commit conventions and version and changelog instructions to `COMMIT.md`, with a reference from `AGENTS.md`.

## [1.0.8] - 2026/12/16

### ADD

- Add a Gregorian or Shamsi calendar preference independent of English and Persian language selection. Show the choice below Language in Settings and include it in SQLite backups.
- Support Shamsi date selection and formatting across memories, birthdates, filters, and analytics, with labeled Gregorian fallback for dates outside the supported range.

### FIX

- Reload the calendar and first day of the week immediately after restoring a backup. Default missing calendar preferences to Gregorian.
- Preserve explicit expense date ranges across tab changes and keep the selected expense day within the displayed range.

### REFACTOR

- Use shared calendar conversion for picker navigation, calendar-year heatmaps, and birthday recurrence, including leap-day handling. Keep stored dates and the database schema unchanged.
- Add the `jalaali-js` dependency and document calendar behavior and limitations in the README.

### TEST

- Add calendar conversion, localization, year-boundary, birthday, and preference regression tests.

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
