/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDate, calendarParts, daysInMonth, lastYear, yearRange } from '../src/calendar';
import { getUpcomingBirthdays, localDateKey } from '../src/domain';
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
