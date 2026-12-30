# What Memoix does

Memoix is a personal journal for Android and iOS. It keeps notes and expenses on one timeline, so you can revisit a day and see what you spent along the way. It works offline without an account.

## One afternoon, two memories

Memoix calls each entry a **memory**. Tap **+** to write a memo or record an expense. Both need text, and you can set the date and time to when the event happened.

| Type | What you write | Amount |
| --- | --- | --- |
| Memo | `@sara and I finally got the kite in the air at &river_park.` | — |
| Expense | `Ice cream with @sara after flying the kite. #food #outing` | 8.50 |

When you save, Memoix links each entry to the people (`@`), places (`&`) and tags (`#`) you marked in the text. Open `@sara` under **Library → People** and you'll see both memories. Open `&river_park` under **Library → Places** and you'll see only the memo. Memoix doesn't track your location or infer where you bought the ice cream.

You can write without markers, too. The entry still appears on the timeline, and an expense still counts toward your spending total.

## Finding something again

In **Memories**, choose a date range and combine markers to narrow the list. An entry must match every marker you select. In the example, `@sara` and `#food` together find the ice cream. Typing `kite` won't find either entry. **The timeline has no full-text search.**

In **Library**, you can search people, tags and places by name and open their linked memories. You can add a photo, phone number or birthday to a person's profile. Upcoming birthdays appear in Memories. You can give a place a display name such as “River Park” while keeping `&river_park` in your entries.

## What the numbers mean

**Memories → Analytics** uses the same dates and markers as the timeline. It counts matching entries, shows the gaps between them and plots activity on a calendar. Select a day to read the entries behind the count. Two entries about one outing count as two memories.

**Spend** has its own date range and opens on the current week. It totals the expenses you enter by hand. You can inspect each day's purchases and compare spending by tags or people. Two details affect how you read the results.

- The daily average includes every day in the range, even days later this week with no expenses recorded.
- The breakdown groups exact combinations. The ice cream contributes 8.50 to the `#food #outing` group. An expense tagged only `#food` goes in a separate group.

Memoix doesn't import bank transactions, set budgets or convert currencies. Use one currency if you want meaningful totals.

## Keeping your journal

In **Settings**, you can choose English, Persian or German independently of the Gregorian or Shamsi calendar. You can also change the theme, choose when the week starts and enable app lock on supported devices.

Memoix stores your journal on your device. App lock controls who can open the app. It doesn't encrypt the database or exported backups.

**Before switching phones or uninstalling, export a ZIP backup** from Settings and keep it somewhere private off the device. It includes the journal and profile photos. Memoix has no device sync or automatic cloud backup. Restoring a backup replaces the current journal and profile photos on that device. It won't merge two journals.

See the [README](../README.md) for detailed controls, platform differences and development instructions.
