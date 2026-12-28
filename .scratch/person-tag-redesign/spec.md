# Memoix · Person and tag profiles

**Design review · 28 December 2026 · Approved for implementation**

People open a profile to revisit memories and follow connections. Show who or what the page is about, then get to the memories quickly. Keep editing available from the pencil in the header.

## What changes

| Surface | Scope |
| --- | --- |
| Person and tag profiles | Shared layout, compact header, related people and tags, sortable linked memories |
| Person and tag forms | Dedicated full-screen create and edit views |
| Main Memories screen | Shared related chips, memory cards and their interactions only |
| Existing Memo and Expense editor | Open the existing editor from all three lists. Keep its design and behavior unchanged. |

Use the redesigned Settings screen for surfaces and grouped fields, Expenses for section headings and amount typography, and the Memo editor for the placement of form actions. Follow existing theme spacing, typography and color choices.

## 1. Profile layout

These sketches show hierarchy and sample content. Brackets indicate controls. Content and labels adapt to the selected language and calendar.

~~~text
‹                                    ✎

(photo)  Parwaneh Aghchelou
         @parwaneh

My lovely daughter ❤️
Details                              ⌄

[#cable_play · 28] [#play · 15] [#cute · 9]
[@pari · 20] [@setareh · 18] [@sorena · 15]

Memories  102                       ↓↑

  5 Dey 1405                   8:57 PM
  @parwaneh wanted to get petted so badly.
  I petted her for 20mins when i got home
~~~

~~~text
‹                                    ✎

 (#)    #coffee

[#hangout · 9] [#fun · 5] [#wow · 5]
[@hashemov · 45] [@ahmad · 40] [@arash · 10]

Memories  283                       ↓↑

  7 Dey 1405                  11:09 AM
  90,000
  #coffee &dake_mirza
  [&dake_mirza]
~~~

- Place the identity row directly on the page background. Use a back arrow and pencil in the navigation bar. Remove the Memories/Edit tabs, uppercase Back label and avatar picker from the browsing view.
- **Person.** Show a circular photo or initial, bold full name and accent-colored handle. If the full name is missing, use the handle once as the heading. Show the description when present. A collapsed Details row reveals the birthday and phone number. Omit empty fields and hide Details when both are absent.
- **Tag.** Show a simple hash symbol on a softly tinted surface beside the bold tag name. Omit person-specific details.
- Scroll the full header and related chips with the list. As the identity leaves the viewport, show the person or tag name in the compact navigation bar. Keep Back and Edit accessible above the content and clear of system bars.
- Use a bold, sentence-case **Memories** heading, a muted total count and the existing sort control. Start newest first on a fresh visit. Preserve the selected direction when returning from another screen. Keep incremental loading.
- Hide empty chip rows and unused space. For zero linked memories, show a short message such as “No memories yet.” Keep loading and error states distinct from an empty list.

## 2. Related chips and memory badges

The two rows above the list help people discover connections. Badges inside a card describe that particular memory. Keep the two visually distinct.

| Element | Visual treatment | Main Memories | Person or tag profile |
| --- | --- | --- | --- |
| Related tags and people | Two horizontally scrolling rows, individual colors, subtle tinted fills, muted counts, no outlines | Add the selected marker to the current filters | Open the corresponding profile |
| Person or tag badge inside a card | Neutral, subtly raised, borderless and easy to tap | Open the corresponding profile | Open the corresponding profile |
| Place badge inside a card | Neutral, informational | No place navigation | No place navigation |

Keep the existing ranking and counts for related chips. Show up to ten tags followed by up to ten people in their respective rows. The active context determines what to omit from both related chips and card badges.

| Context | Omit |
| --- | --- |
| Unfiltered Memories | Nothing |
| Person profile for `@parwaneh` | `@parwaneh` |
| Tag profile for `#coffee` | `#coffee` |
| Memories filtered by `@parwaneh #love` | Both `@parwaneh` and `#love` |

Match by marker type and normalized name. A filter for `#love` leaves `@love` visible. Apply the same rule to every active marker in a multi-marker search. Drop the badge row and its spacing if no badges remain. These omissions affect display only. Preserve the original text, highlights, links and counts.

## 3. Shared memory cards

Use the same component on the timeline and both profiles. Cards have a solid surface, soft corners, comfortable padding, consistent gaps and subtle press feedback. Use the existing Legacy styling exceptions.

1. Put the muted date and time at opposite ends of the top row. Use the selected calendar and locale.
2. For expenses, put the formatted amount on its own line in bold accent text, slightly larger than the body. Remove the diagonal ribbon and hyphen separator.
3. Use readable body text with increased line spacing. Keep manually applied highlights and respect the highlights setting. Leave inline markers in the original text style.
4. Collapse text longer than approximately six rendered lines. Offer **Show more** and **Show less** inline only when the text overflows. Keep the amount, timestamp and badges outside the collapsed text.
5. Wrap remaining badges below the text in the existing order of people, tags and places.

Tapping the card body opens the saved entry by ID in the existing Memo or Expense editor. Tapping an interactive badge or expansion control performs only that action. The existing editor handles save, delete and close. Return to the originating list and refresh affected content.

## 4. Person and tag forms

The pencil opens a dedicated full-screen form. Creation uses the same layout with empty fields, an appropriate title and no trash action.

~~~text
×             Edit person             Trash

               (photo) ✎

  Full name       Parwaneh Aghchelou
  ─────────────────────────────────────
  Handle          @parwaneh

  Birthday        6 Shahrivar 1403
  ─────────────────────────────────────
  Phone number    Optional

  Description
  My lovely daughter ❤️

                [✓ Save]
~~~

- **Person.** Center a larger photo or initial with a small overlapping pencil. Tap to choose a photo. When one exists, offer Choose photo, Remove photo and Cancel. Preview changes locally until Save. Group full name and handle together, birthday and phone together, and give the multiline description its own surface. Keep the date picker and clear action.
- **Tag.** Autofocus a single name field. Keep the full-screen layout and leave the remaining space open.
- **Fields.** Use persistent labels and subtle dividers. Show a fixed accent-colored `@` or `#` prefix outside the editable name. Preserve existing validation and avoid duplicate prefixes. Remove the permanent usage hints.
- **Rename.** If the normalized handle or tag name changes, show the affected linked-memory count below the field, for example “Renaming this tag will update 283 linked memories.” Hide the message when the change is reverted. Keep the existing rename behavior without a second confirmation.
- **Save.** Pin a full-width accent Save button above the keyboard and bottom safe area. On success, show the updated or newly created profile. Keep the draft accessible on error.
- **Close.** The close icon, system Back and dismissal gestures offer Keep editing or Discard changes when there are unsaved changes, including avatar changes. An unchanged form closes immediately.
- **Delete.** For existing records, show a trash icon in the top bar. Confirm deletion and explain that linked memories retain their text. Return to a valid previous screen after deletion.

## 5. Navigation, themes and accessibility

- Each profile opens on the navigation stack. Back retraces the path, for example `@parwaneh → #play → @pari`. Preserve the previous list's filters, sort direction, expanded cards and scroll position wherever possible, including beyond the first loaded page.
- Refresh edited content and totals. If an edit removes the marker that linked a memory to the current profile, remove that card and preserve the reader's place among the remaining entries where possible.
- Use restrained transitions for the compact header, Details and text expansion. Respect reduced motion. Provide accessible names for icon controls and announce expanded or collapsed states.
- Dark, Light and Pink share the modern layout and use their own theme colors. Legacy keeps its terminal styling, square surfaces and borders. Check English, German and Persian, including RTL navigation, mixed-direction text, localized numbers and both Gregorian and Shamsi dates.

## 6. Review checklist

- [ ] Open a person with no full name and a tag with no memories. Neither shows duplicate headings, empty rows or placeholder cards.
- [ ] Search for `@parwaneh #love`. Both markers disappear from the top rows and card badges. Their text remains readable inside memories. Clearing the filters restores the badges.
- [ ] Open a related profile from a card, navigate to another via a chip, then go back twice. The original search and reading position survive.
- [ ] Open a note and an expense from each list. Confirm the unchanged editor opens, and that saving, deleting and exiting return to the correct list.
- [ ] Expand a highlighted long memory and tap a badge. Neither action opens the editor. Check a short memory has no expansion control.
- [ ] Change or remove an avatar, then discard. Confirm the saved photo is unchanged. Repeat and save. Check the updated profile.
- [ ] Create, rename and delete both a person and a tag. Verify the rename count, delete explanation, resulting memory text and return destination.
- [ ] Check the theme, language, calendar, keyboard, reduced-motion and system-bar cases above on Android and iOS.

## Outside this redesign

No new statistics, profile analytics, place pages or changes to the timeline's search controls, date filters, birthday announcements or analytics. The [Places follow-up](../places/issues/01-places-section.md) covers future place navigation. Preserve existing storage and data semantics. Update the README when the implemented behavior changes.
