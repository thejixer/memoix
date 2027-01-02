# Memoix Mobile

Memoix is an offline-first journal for notes and expenses. Write entries in a shared timeline, then use `#tags`, `@people`, and `&places` in the text to link related entries.

Read [What Memoix does](./docs/project-overview.md) for a short example of how the journal works, what the numbers mean, and how to keep your data.

The documented product in this repository is an Expo mobile app in [`mobile/`](./mobile/). It stores its data on the device in SQLite and does not require an account or network connection. There is no backend, device-to-device sync, or automatic cloud backup.

## What the app does

- **Entry editor:** Tap or swipe between Memo and Expense without losing the draft. Tap the date or time above the text to change it. Save stays at the bottom, above the keyboard when it’s open. While writing, tap `#`, `@`, or `&` beside Save to insert a marker at the cursor or replace selected text. Swipe through matching suggestions and tap one to complete it. Closing an unsaved draft prompts you to keep editing or discard it. The trash icon appears only when editing a saved entry.
- **Memories:** Create, edit, and delete notes and expenses. Entries have editable dates and times. On Android, selecting text in the editor opens an in-place menu with highlight colors, Copy, and Highlight; tapping a color applies it immediately, and tapping the same color again removes it from that selection. Android's system Cut/Copy/Paste toolbar also appears next to this menu, because hiding it clears the selection. Highlights can be turned off under Settings > Preferences > Text highlights; while off, the highlight menu and all highlight colors are hidden, and existing highlights are kept for when they are turned back on. Highlights also appear on memory cards and are included in backups. Switch between newest-first and oldest-first ordering in the main timeline and in linked-memory lists on person, tag and place profiles. Each list type keeps its own direction for the current screen session and starts newest first when reopened. Expense amounts must be non-negative and currently accept up to 15 integer digits and 2 decimal places. Whole-number amounts suit the intended use case; decimal input remains supported.
- **Memory cards** show the date and time above each entry and the amount on a separate line for expenses. Use Show more and Show less to expand or collapse entries longer than six lines. Tap the body of a card on the timeline or a profile to open the existing entry editor. Tap a person, tag or place badge to visit its profile.
- **Create-memory deep links:** Open `memoix://memory-editor?text=...` to start a new draft with the supplied text in the memory input. The input receives focus, and the user can edit the text, switch to an expense, add details, and save manually. Opening a link never saves the draft. An empty `text` value opens the blank create-memory page. Links can also update the draft when Memoix is already open. The `memoix://` scheme requires Memoix to be installed on the device; it does not provide an HTTPS browser fallback. The [integration guide](./docs/integrations/memoix-deep-links.md) covers URL encoding and device verification.
- **Entity links:** Saving an entry extracts `#tags`, `@people`, and `&places` from its text and links them to entities in the database. Markers stay in the entry text. Names support Unicode letters, numbers, and underscores. Saving a new `&place` marker creates the place automatically.
- **Timeline** — Tap or swipe the Memories and Analytics tabs to switch views. The date control stays visible as you scroll. On the list, tap Newest or Oldest beside the result count to reverse the order. Upcoming birthdays from today through seven days ahead open the corresponding profile.
- **Marker filters** — Search by `#tag`, `@person`, and `&place`. Entries must match every marker. Plain words do not run a full-text search. While the search keyboard is open, the marker buttons above it insert at the cursor or replace a selection. Tap a suggestion, type a space, or submit to turn markers into removable filters. The search field’s × clears the markers and keeps the date range.
  - The colored rows show up to ten related tags and ten people with their counts. Entity colors stay consistent across Library, the timeline, and profiles. Tap a chip on the timeline to add a filter, or on a profile to visit that person or tag. The rows and card badges omit active filter markers or the current profile marker. The original entry text stays visible.
- **Date filters** — In Memories and Spend, tap the date in the header to open the same bottom sheet. The header stays visible as you scroll. Choose All time, Today, This week, This month, Last 30 days through today, or This year. The week, month and year presets include the full calendar period. For a custom range, you can leave either date open. Tap Apply to update the current screen or dismiss the sheet to discard changes. Memories starts with All time and shares its range with the Analytics view. Spend has its own range and opens on This week.
- **Date picker** — Entry dates, birthdays and custom date filters share a six-row calendar. The month arrows stay in place as you browse. On small screens, scroll the weeks between the fixed controls. A ring marks today and a filled circle marks your selection in every theme, including Legacy. Selected numbers are white in Light and Pink, near-black in Dark and black in Legacy. Both the ring and fill appear when you select today. Tap **Today** to jump to the current date and select it while keeping the entry time.
  - Tap the month heading to enter a year and choose a month. The current month has an outline when viewing the current year. **Done** changes the month in view and the back arrow cancels that jump. Neither changes the selected day.
  - Tap **Save** to use the selected date. Closing the picker with × or tapping outside discards your changes. Android Back returns from month selection or dismisses the calendar. For date filters, **Save** updates the draft range and **Apply** runs the filter.
- **Time picker** — Memos, expenses and Health sync schedules share a themed analogue clock on Android and iOS wherever those features are available. The time field and picker use the device’s 12- or 24-hour setting and the app’s language and digits. Other time displays, including memory cards, follow the app language.
  - Tap or drag to choose an hour. Release to move to minutes. The dial labels every five minutes, but you can select any minute. Tap the digital hour or minute to switch back and forth. In 12-hour mode, choose AM or PM. In 24-hour mode, the outer ring shows 1–12 and the inner ring shows 00 and 13–23.
  - Tap the keyboard icon to type Persian or Latin digits and the clock icon to return to the dial. Switching modes keeps the draft. Screen reader users can adjust hours and minutes independently. The dial respects reduced motion and uses system haptic feedback where available.
  - **OK** updates the entry draft without changing its date, or saves a Health sync schedule immediately. Invalid times, including times skipped by a local clock change, cannot be confirmed. **Cancel**, tapping outside or dismissing the dialog with Android Back discards the selection.
- **Library** opens on People. Switch to Tags or Places to browse chips with linked memory counts. Search with or without the `@`, `#` or `&` prefix. Sort by usage or name. Each list saves its own sort preference across restarts. Add people and tags from the header.
- **Places** can be found by marker or display name in Library. Tap a place to see its pin, marker, related tags and people, and linked memories. Use the pencil to set or clear an optional display name and description. The name appears in Library and on the profile, falling back to the marker. Suggestions show the name alongside the marker and insert only the marker. Editing a place leaves memory text and links unchanged. Places with no remaining links stay in Library. There is no manual creation, marker renaming, deletion, merging or location tracking for places.
- **People, tags and places** open to a profile with a list of linked memories. The list shows the memory count and the same Newest/Oldest arrow control as the timeline when there are at least two memories. A single memory shows the count alone, and an empty list shows an empty-state message. A person’s profile shows their display name or handle, avatar or initial, and any description. Expand Details to see a saved birthday or phone number. As you scroll, the name moves into the top bar. Going back through profiles keeps your filters, sort order and expanded cards while refreshing linked entries. Edits that change which entries appear or their size can shift the scroll position.
- **Profile editing** opens from the pencil. Use the same form to create a person or tag. Save opens the new or updated profile. For people, you can choose, replace or remove a photo. Avatar changes take effect on save. Closing a changed form prompts you to keep editing or discard the draft. Changing a handle or tag name shows how many linked memories will be updated. Saving rewrites the marker in those entries. The trash icon asks for confirmation before deleting the person or tag. Deletion removes the links and leaves entry text intact.
- **Memory analytics** — The total and first and last entry dates cover all matching memories. With two or more entries, the summary also shows average, median, standard deviation, shortest and longest time between entries.
  - The year arrows change only the activity heatmap. Scroll horizontally, tap a day or step with the arrows. The chart selects today when it falls in the displayed year and date range, otherwise the latest matching day. A year without matches shows an empty state. Expand the chart to switch between portrait and landscape where supported.
  - On a day with matches, **View memories** opens that day with the same markers. **Back to Analytics** restores the previous filters, year and selected day. Applying a new date range starts a new search.
- **Expense analytics:** For All time or an open-ended range, Spend uses the first or last recorded expense date for each missing boundary, with the current week as a fallback.
  - The summary shows the range total, daily average, median, population standard deviation, and highest and lowest daily totals. Zero-spend days count, including future days in the current week or month. Tap a high or low to inspect the earliest day with that total.
  - The chart selects today when it falls in the range, otherwise the final day. Tap or drag across the chart to inspect a day, or use the arrows to step one day at a time. The daily list shows the total and each expense’s amount, time, tags, people, and places. Toggle the mean, median, and standard deviation guides independently. Mean and median start on. The band starts off and shows one standard deviation on each side of the mean, clipped at zero. Expand the chart to switch between portrait and landscape manually where supported.
  - In Spending breakdown, switch between Tags and People to compare totals for exact combinations across the range. Each view excludes expenses missing that kind of link and shows the top five combinations. Show all reveals up to 20.
- **Settings:** Preferences opens first. Tap a section to expand it and close the previous one, or tap the open section to collapse it. Closed sections show the current theme, language and calendar, app lock status, enabled health metrics and the latest check, supported backup formats, or app version.
- **Preferences:** Choose from four theme previews, set the first day of the week, and manage text highlighting and its color palette together. A checkmark identifies the selected theme. The palette appears only while text highlighting is enabled. The week-start setting controls calendar pickers, the memory activity heatmap, and the default week shown in expense analytics. Highlight colors are shared across memories; removing a color does not alter existing highlights.
- **Journal icon** — Changing the theme updates Memoix immediately. On Android, the [launcher icon](./docs/launcher-icons.png) updates once Memoix is offscreen, for example when you return home or switch apps. Only the last theme you chose is applied. If Android interrupts the update, Memoix queues the saved theme again at startup. Your launcher may take a moment to refresh. Android's system-wide themed icons can replace the app colors with a system tint. The iOS icon stays fixed. The in-app splash and lock screens use the selected palette once preferences load. The initial native launch screen can briefly show the default colors.
- **Health sync** is off by default. On Android, turn it on under **Settings > Health sync** in Memoix to request the selected Health Connect permissions and run the first import. Installation, startup and backup restore never request access. With sync on, tap the section header to expand or collapse the controls. The switch remains visible.
  - **Sync now** checks recent dates, including today. The result distinguishes an empty read, unchanged entries, imported entries, partial sync and failure. **Sync details** shows what happened for each date and metric. **View entries** opens the selected tag’s profile after an import or tag conflict.
  - Change the entry tag (default `#daily_health`), choose the time for each job, switch Main sleep, Naps, Steps and Distance independently, and preview a sample entry. Enabling a metric can request its missing permission. Sleep and naps share access. **Permissions** shows current access and lets you retry missing grants or open Health Connect. Manual sync can still import permitted metrics when background access is unavailable or denied.
  - Sleep runs at 14:00 by default and checks today and the preceding two days. A session belongs to the local date it ends. The longest session is Sleep, with its start and end times. Other sessions are summed into Naps without times. Overlapping records are resolved by keeping longer sessions first. Durations include the full session interval.
  - Activity runs at 00:30 by default and checks the preceding three days. Steps and distance use Health Connect aggregation. Positive totals are accepted even if the source list is empty. A zero without a source is treated as missing. Manual sync also includes today’s activity. Android may delay background work. Expo’s background worker requires a network connection, while manual sync works offline. Force-stopping the app can pause background work until the app is opened again.
  - Entries are ordinary memos linked through the chosen tag. A single existing memo with that tag on the same date is reused. Sync replaces the first line matching each imported metric’s generated format, such as `Steps: 3210`. Generated labels stay in English. Other text and its highlights are preserved. A missing or failed reading leaves the previous value intact. If an entry changes while you edit it, Memoix keeps your draft open so you can copy it before reopening the entry.
  - Multiple matches or a tagged expense cause a conflict for that date. Other dates can still sync. Changing the tag updates tracked entries and the setting together. A conflict cancels the rename. Turning sync off stops scheduled imports and keeps memories and preferences.
  - Health data stays on the device unless you export a backup. Unencrypted backups include health memories, settings and the latest sync report. The report records outcomes by date and metric without storing a second copy of the readings. iOS shows Health sync as unavailable and can still display the memories.
- **About:** View the current app version in Settings > About.
- **Language:** English is the default. Choose **فارسی** or **Deutsch** under **Settings → Preferences → Language** to switch in place to Persian or German. Persian uses a right-to-left layout and Persian digits; German uses German date and number formatting, including comma decimal separators for expense entry. Expense entry accepts Persian and Latin digits. System controls, including the keyboard and share sheet, follow the system language.
- **Calendar:** Choose **Gregorian** (default) or **Shamsi** (شمسی) under **Settings → Preferences → Calendar**, directly below Language. Calendar and language are independent preferences: both calendars work with English, Persian, and German. The choice immediately updates date pickers, memory cards, birthdates, filters, charts, and analytics. For example, March 21, 2026 appears on a Shamsi memory card as **1 Farvardin 1405** in English or German and **۱ فروردین ۱۴۰۵** in Persian. Switching leaves stored dates, times, selected filter days, language, and the first day of the week unchanged. Each time Spend opens, its date range resets to the current week based on the configured first day of the week.
- **Calendar years and birthdays:** Switching calendars returns the activity heatmap to the current year in that calendar. A Shamsi year runs from 1 Farvardin through the last day of Esfand. Upcoming birthdays repeat by month and day in the selected calendar, so switching calendars can change a reminder date. In non-leap years, 30 Esfand falls back to 29 Esfand and February 29 to February 28. Shamsi supports years 1–3177. Dates outside that range use a labeled Gregorian fallback and follow Gregorian birthday rules.
- **App lock:** On supported iOS and Android devices, require device authentication to open Memoix. After successful authentication, switching away and returning within two minutes does not require another prompt; Memoix never locks just because two minutes passed while it stayed open. Returning after two minutes requires authentication. Memoix cannot distinguish a phone screen lock from other backgrounding, so locking the phone does not immediately end the window. The device passcode can be used as a fallback. Enabling app lock also enables the platform's screen privacy protection.
- **Backup and restore:** Export a ZIP backup containing the SQLite database, including place details, and avatar images. Older backups without place details restore with blank display names and descriptions for places. Restore accepts a validated Memoix database file or ZIP backup and replaces the current database and avatar files on the device. The saved language, calendar, and first day of the week take effect immediately after restore. Missing or unsupported values default independently to English, Gregorian, and Sunday.

## Data and privacy

The SQLite database is the source of truth for memories, people, tags, places, their links, and app settings. Person avatars are stored as image files in the app’s private storage, with their paths recorded in SQLite. The app does not send this data to a server.

The app lock controls access through the app UI; it is not database encryption. The database and avatar files remain in the app’s local storage. Exported backups are not encrypted, so keep backup files somewhere private.

On Android, the app can save ZIP backups to a folder selected by the user. On iOS, it exports through the system share sheet. A restore validates database integrity, required tables, and schema version before replacing current data; it also keeps a temporary database copy to attempt recovery if replacement fails. SecureStore items such as the app lock preference are separate from the SQLite backup. Uninstalling the app or losing the device can remove local data that has not been backed up.

## Development

### Open the create-memory page from another project

Use the `memoix://memory-editor` route and URL-encode the text as the `text` query parameter. For the full contract, sender example, caveats, and verification checklist, see the [Memoix integration guide](./docs/integrations/memoix-deep-links.md). For example, in JavaScript:

```js
const params = new URLSearchParams({ text: 'I just #shave-d #self_care' });
const memoixUrl = `memoix://memory-editor?${params.toString()}`;
```

Open `memoixUrl` on a device with Memoix installed. Memoix opens a new memory draft with that text in the input and focuses the input. The user can edit the draft, switch it to an expense, add dates or other details, and save it from Memoix. Opening the link does not save anything automatically. `memoix://memory-editor?text=` opens the create-memory page with an empty input.

### Requirements

- Node.js 22.13 or later
- npm
- Android or iOS device/emulator for native app testing
- Android Studio/Android SDK for local Android builds, or Xcode for local iOS builds

### Install and start

```sh
cd mobile
npm ci
npm start
```

Use the Expo CLI prompts to open the app on a connected device or emulator. To generate and run a native project locally, use `npm run android` or `npm run ios` with the corresponding platform toolchain installed.

Launcher icon switching requires a native Android build. Expo Go uses its own icon. After changes to the [journal artwork](./mobile/assets/journal.json) or [icon plugin](./mobile/plugins/withThemeLauncherIcons.js), run `npx expo prebuild --platform android` from `mobile/` and rebuild. To check switching, turn off Android's themed icons, select several themes in Settings and confirm the screen stays open. Return home, check the icon matches the final selection and reopen Memoix from that icon.

### Project checks

Run from `mobile/`:

```sh
npm run typecheck
npm run lint
npm test
```

Health Connect requires Android API 26 or later and a new native development or release build. Expo Go cannot provide this integration. The Android config plugin sets the minimum SDK, adds the Health Connect permission rationale and keeps the WorkManager database constructor when minification is enabled. Rebuild after native dependency or plugin changes. Google Play distribution also requires the appropriate health data declarations and a privacy policy.

The Android GitHub Actions workflow runs typecheck and lint, then builds a release APK when manually dispatched or when matching changes are pushed to the `mobile` or `mobile-app` branches. It installs dependencies, generates the Android project with Expo prebuild, and runs Gradle.

### Add a translation

Add a JSON catalog in `mobile/src/locales/` using `en.json` as the key and placeholder reference. Register the catalog, locale identifier, display name, Shamsi month names, and reading direction in `mobile/src/locale.ts`. Missing translations fall back to English.

## Project layout

```text
mobile/src/app/          Expo Router route definitions and tab navigation
mobile/src/screens/      Screen-level workflows
mobile/src/components/   Reusable React Native UI components, including floating-label fields and KPI cards
mobile/src/calendar.ts   Local Gregorian and Shamsi date conversion and year boundaries
mobile/src/database.ts   SQLite schema, queries, writes, backup, and restore
mobile/src/domain.ts     Data types, marker parsing, filtering, and statistics
mobile/src/theme.ts      Theme palettes and theme context
mobile/app.json          Expo app configuration and native plugins
.github/workflows/       Android APK build workflow
```

The app uses Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router, and Expo SQLite. Native Android and iOS project directories are generated by Expo rather than committed to this repository.
