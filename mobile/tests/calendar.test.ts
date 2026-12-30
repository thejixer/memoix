/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDate, calendarParts, daysInMonth, lastYear, yearRange } from '../src/calendar';
import { adjacentMonth, pickerWeeks, todayWithTime } from '../src/datePicker';
import { getUpcomingBirthdays, localDateKey } from '../src/domain';
import { chartDayIndex, dailyStatistics, expenseRange, initialExpenseDay } from '../src/expenseAnalytics';
import { createLocale, readLocalePreferences, timestampOptions } from '../src/locale';

test('Shamsi picker round trips local days and preserves the time across Nowruz', () => {
  const time = new Date(2026, 0, 1, 23, 45, 12, 123);
  const date = calendarDate('shamsi', 1405, 1, 1, time);
  assert.equal(localDateKey(date), '2026-03-21');
  assert.equal(date.getTime(), new Date(2026, 2, 21, 23, 45, 12, 123).getTime());
  assert.equal(localDateKey(time), '2026-01-01');
  assert.deepEqual(calendarParts('shamsi', new Date(date.toISOString())),
    { calendar: 'shamsi', year: 1405, month: 1, day: 1 });
  for (const year of [1, 1399, 1403, 1404, lastYear.shamsi]) {
    for (let month = 1; month <= 12; month++) {
      for (let day = 1; day <= daysInMonth('shamsi', year, month); day++) {
        const picked = calendarDate('shamsi', year, month, day);
        assert.deepEqual(calendarParts('shamsi', picked), { calendar: 'shamsi', year, month, day });
        assert.match(localDateKey(picked), /^\d{4}-\d{2}-\d{2}$/);
      }
    }
  }
});

test('heatmap query bounds include the last day of Esfand and stop before Nowruz', () => {
  const leap = yearRange('shamsi', 1403);
  const common = yearRange('shamsi', 1404);
  assert.equal(daysInMonth('shamsi', 1403, 12), 30);
  assert.equal(daysInMonth('shamsi', 1404, 12), 29);
  assert.equal(localDateKey(leap.start), '2024-03-20');
  assert.equal(localDateKey(leap.end), '2025-03-20');
  assert.equal(localDateKey(common.start), '2025-03-21');
  assert.equal(localDateKey(common.end), '2026-03-20');
  assert.equal(localDateKey(yearRange('gregorian', 2025).end), '2025-12-31');
});

test('language controls digits, direction and time independently of calendar', () => {
  const date = new Date(2026, 2, 21, 15, 5);
  for (const language of ['en', 'fa'] as const) {
    const gregorian = createLocale(language);
    const shamsi = createLocale(language, 'shamsi');
    const time = gregorian.formatDate(date, { hour: '2-digit', minute: '2-digit' });
    assert.equal(shamsi.direction, gregorian.direction);
    assert.equal(shamsi.formatDate(date, { hour: '2-digit', minute: '2-digit' }), time);
    assert.equal(shamsi.formatDate(date, timestampOptions),
      (language === 'en' ? '1 Farvardin 1405, ' : '۱ فروردین ۱۴۰۵، ') + time);
    assert.match(gregorian.formatDate(date), language === 'en' ? /2026/ : /۲۰۲۶/);
    assert.equal(shamsi.formatDate(date, { month: 'numeric', day: 'numeric' }),
      language === 'en' ? '1/1' : '۱/۱');
    assert.equal(shamsi.formatDate(date, { month: 'long', year: 'numeric' }),
      language === 'en' ? 'Farvardin 1405' : 'فروردین ۱۴۰۵');
  }
});

test('exceptional dates retain an explicit Gregorian label in Shamsi mode', () => {
  for (const date of [calendarDate('gregorian', 1, 1, 1), calendarDate('gregorian', 9999, 12, 31)]) {
    assert.equal(calendarParts('shamsi', date).calendar, 'gregorian');
    assert.match(createLocale('en', 'shamsi').formatDate(date), /\(Gregorian\)/);
    assert.match(createLocale('fa', 'shamsi').formatDate(date), /\(میلادی\)/);
  }
});

test('birthdays follow the calendar across New Year and clamp leap days', () => {
  const person = { id: 1, fullName: 'Sam', mentionKey: 'sam', birthdate: '2024-03-20' };
  const today = new Date(2026, 2, 19);
  assert.equal(getUpcomingBirthdays([person], today, 7, 'shamsi')[0].daysUntil, 2);
  assert.equal(getUpcomingBirthdays([person], today)[0].daysUntil, 1);
  const esfand = { ...person, birthdate: '2025-03-20' };
  assert.equal(getUpcomingBirthdays([esfand], today, 7, 'shamsi')[0].daysUntil, 1);
  const feb = { ...person, birthdate: '2024-02-29' };
  assert.equal(getUpcomingBirthdays([feb], new Date(2025, 1, 28))[0].daysUntil, 0);
});

test('startup and restore read the saved calendar and reset missing or unsupported settings', async () => {
  const settings = new Map([['language', 'en'], ['calendar_system', 'shamsi'], ['week_starts_on', '6']]);
  const read = () => readLocalePreferences(async key => settings.get(key) ?? null);
  assert.deepEqual(await read(), { language: 'en', calendar: 'shamsi', weekStartsOn: 6 });
  settings.set('language', 'fa');
  settings.set('calendar_system', 'unknown');
  assert.deepEqual(await read(), { language: 'fa', calendar: 'gregorian', weekStartsOn: 6 });
  settings.clear();
  assert.deepEqual(await read(), { language: 'en', calendar: 'gregorian', weekStartsOn: 0 });
});

test('Spend presets use complete local weeks, calendar months and 30 inclusive dates', () => {
  const now = new Date(2026, 2, 21, 0, 30);
  assert.deepEqual(expenseRange('week', 'shamsi', 6, now), { since: '2026-03-21', until: '2026-03-27' });
  assert.deepEqual(expenseRange('week', 'gregorian', 0, now), { since: '2026-03-15', until: '2026-03-21' });
  assert.deepEqual(expenseRange('month', 'shamsi', 0, now), { since: '2026-03-21', until: '2026-04-20' });
  assert.deepEqual(expenseRange('month', 'gregorian', 0, new Date(2024, 1, 5)),
    { since: '2024-02-01', until: '2024-02-29' });
  assert.deepEqual(expenseRange('last30', 'gregorian', 1, now), { since: '2026-02-20', until: '2026-03-21' });
});

test('Spend selects today or the final day and keeps zeros and the first tied extreme', () => {
  const days = [0, 4, 4, 0].map((total, index) => ({ total, date: `2026-12-0${index + 1}` }));
  assert.equal(initialExpenseDay(days, '2026-12-02'), days[1]);
  assert.equal(initialExpenseDay(days, '2026-11-30'), days[3]);
  assert.equal(initialExpenseDay([], '2026-11-30'), undefined);
  assert.deepEqual(dailyStatistics(days), {
    mean: 2, median: 2, standardDeviation: 2, highest: days[1], lowest: days[0],
  });
  assert.equal(dailyStatistics(days.slice(0, 3)).median, 4);
});

test('chart scrubbing rounds to the nearest day and clamps either edge', () => {
  assert.equal(chartDayIndex(-4, 200, 7), 0);
  assert.equal(chartDayIndex(99, 200, 7), 3);
  assert.equal(chartDayIndex(212, 200, 7), 6);
  assert.equal(chartDayIndex(191, 200, 1), 0);
});

test('the picker reserves six full rows for every month and week start in both calendars', () => {
  const date = new Date(2026, 1, 1);
  for (const [calendar, year] of [['gregorian', 2026], ['shamsi', 1403]] as const) {
    for (let month = 1; month <= 12; month++) {
      for (let start = 0; start < 7; start++) {
        const weeks = pickerWeeks({ calendar, year, month }, start, date, date);
        assert.equal(weeks.length, 6);
        assert.ok(weeks.every(week => week.length === 7));
        const cells = weeks.flat();
        assert.equal(cells.findIndex(Boolean), (calendarDate(calendar, year, month, 1).getDay() - start + 7) % 7);
        assert.deepEqual(cells.flatMap(cell => cell ? [cell.day] : []),
          Array.from({ length: daysInMonth(calendar, year, month) }, (_, index) => index + 1));
      }
    }
  }
  const february = pickerWeeks(calendarParts('gregorian', date), 0, date, date);
  assert.ok(february.slice(4).flat().every(cell => cell === null));
});

test('today and the selection are independent, including when both mark the same local day', () => {
  const now = new Date(2026, 2, 21, 0, 5);
  const original = new Date(2026, 2, 25, 21, 37, 45, 50);
  const today = todayWithTime(original, now);
  assert.deepEqual(today, new Date(2026, 2, 21, 21, 37, 45, 50));
  assert.equal(original.getDate(), 25);
  for (const calendar of ['shamsi', 'gregorian'] as const) {
    const view = calendarParts(calendar, now);
    const cells = pickerWeeks(view, 6, original, now).flat();
    assert.deepEqual(cells.find(day => day?.today), { day: view.day, today: true, selected: false });
    assert.deepEqual(cells.find(day => day?.selected),
      { day: calendarParts(calendar, original).day, today: false, selected: true });
    const combined = pickerWeeks(view, 6, today, now).flat();
    assert.deepEqual(combined.find(day => day?.today), { day: view.day, today: true, selected: true });
    const previous = adjacentMonth(view, -1);
    assert.ok(previous);
    assert.ok(pickerWeeks(previous, 6, original, now).flat().every(cell => !cell?.today && !cell?.selected));
  }
});

test('month navigation crosses new year and stops at both calendar boundaries', () => {
  for (const calendar of ['shamsi', 'gregorian'] as const) {
    const first = { calendar, year: 1, month: 1 };
    const last = { calendar, year: lastYear[calendar], month: 12 };
    assert.equal(adjacentMonth(first, -1), null);
    assert.equal(adjacentMonth(last, 1), null);
    const end = { calendar, year: 1404, month: 12 };
    const start = { calendar, year: 1405, month: 1 };
    assert.deepEqual(adjacentMonth(end, 1), start);
    assert.deepEqual(adjacentMonth(start, -1), end);
  }
});
