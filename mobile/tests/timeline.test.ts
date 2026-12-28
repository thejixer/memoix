/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { activityWeeks, allTime, initialActivityDay, initialYear, inBounds, markersIn, orderedBounds, periodBounds, stepDay } from '../src/timeline';

test('timeline filters keep marker order, normalize case and ignore bare symbols and prose', () => {
  assert.deepEqual(markersIn(' @PARWANEH #Love &cafe_1 #love @parwaneh #قهوه # other @ &'),
    ['@parwaneh', '#love', '&cafe_1', '#قهوه']);
  assert.deepEqual(markersIn('coffee'), []);
});

test('presets include local endpoints and honor the selected calendar and first weekday', () => {
  const now = new Date(2026, 2, 22, 23, 45);
  assert.deepEqual(periodBounds('all', 'shamsi', 6, now), allTime);
  assert.deepEqual(periodBounds('today', 'shamsi', 6, now), { since: '2026-03-22', until: '2026-03-22' });
  assert.deepEqual(periodBounds('week', 'shamsi', 6, now), { since: '2026-03-21', until: '2026-03-27' });
  assert.deepEqual(periodBounds('week', 'gregorian', 1, now), { since: '2026-03-16', until: '2026-03-22' });
  assert.deepEqual(periodBounds('month', 'shamsi', 6, now), { since: '2026-03-21', until: '2026-04-20' });
  assert.deepEqual(periodBounds('last30', 'gregorian', 1, now), { since: '2026-02-21', until: '2026-03-22' });
  assert.deepEqual(periodBounds('year', 'shamsi', 6, now), { since: '2026-03-21', until: '2027-03-20' });
  assert.deepEqual(periodBounds('year', 'gregorian', 1, now), { since: '2026-01-01', until: '2026-12-31' });
});

test('custom ranges sort only closed endpoints and open on the nearest relevant year', () => {
  const now = new Date(2026, 4, 1);
  const past = { since: '', until: '2026-03-20' };
  const future = { since: '2028-01-01', until: '' };
  assert.deepEqual(orderedBounds(past), past);
  assert.deepEqual(orderedBounds(future), future);
  assert.deepEqual(orderedBounds({ ...future, until: past.until }), { since: past.until, until: future.since });
  assert.equal(initialYear('shamsi', past, now), 1404);
  assert.equal(initialYear('gregorian', future, now), 2028);
  assert.equal(initialYear('shamsi', allTime, now), 1405);
  assert.equal(inBounds('2026-03-21', past), false);
  assert.equal(inBounds('2028-01-01', future), true);
});

test('every activity cell matches its weekday label for every week start, including leap years', () => {
  for (const [calendar, year, first, last, days] of [
    ['gregorian', 2024, '2024-01-01', '2024-12-31', 366],
    ['shamsi', 1403, '2024-03-20', '2025-03-20', 366],
    ['shamsi', 1405, '2026-03-21', '2027-03-20', 365],
  ] as const) {
    for (let start = 0; start < 7; start++) {
      const weeks = activityWeeks(calendar, year, start);
      const dates = weeks.flat().filter(Boolean);
      assert.equal(dates[0], first);
      assert.equal(dates.at(-1), last);
      assert.equal(new Set(dates).size, days);
      for (const week of weeks) {
        assert.equal(week.length, 7);
        week.forEach((key, row) => {
          if (key) assert.equal(new Date(key + 'T12:00:00').getDay(), (start + row) % 7);
        });
      }
    }
  }
});

test('activity prefers today even if empty, falls back to latest match and stays within the year and filters', () => {
  const counts = { '2024-03-10': 3, '2024-02-29': 2, '2024-03-15': 0, '2025-03-15': 4 };
  const range = { since: '2024-02-29', until: '2024-03-15' };
  assert.equal(initialActivityDay(counts, range, '2024-03-11'), '2024-03-11');
  assert.equal(initialActivityDay(counts, range, '2026-05-01'), '2024-03-10');
  assert.equal(initialActivityDay({}, range, '2024-03-10'), undefined);
  assert.equal(stepDay('2024-03-10', 1, range), '2024-03-11');
  assert.equal(stepDay('2024-03-01', -1, range), '2024-02-29');
  assert.equal(stepDay(range.since, -1, range), undefined);
  assert.equal(stepDay(range.until, 1, range), undefined);
});
