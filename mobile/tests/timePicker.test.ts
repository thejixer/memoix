/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { adjustPart, dialValue, readTime, timeDraft } from '../src/timePicker';

test('confirming a Persian time updates only local hours and minutes on a copy', () => {
  const original = new Date(2026, 2, 21, 23, 15, 12, 123);
  const draft = timeDraft(original, true);
  assert.deepEqual(draft, { hour: '23', minute: '15', pm: true });
  const { date } = readTime(original, { ...draft, hour: '۰۷', minute: '۴2' }, true);
  assert.deepEqual(date, new Date(2026, 2, 21, 7, 42, 12, 123));
  assert.deepEqual(original, new Date(2026, 2, 21, 23, 15, 12, 123));
});

test('12-hour input distinguishes noon and midnight and retains the period', () => {
  const midnight = new Date(2026, 4, 5);
  const draft = timeDraft(midnight, false);
  assert.deepEqual(draft, { hour: '12', minute: '00', pm: false });
  assert.deepEqual(readTime(midnight, draft, false).date, midnight);
  assert.equal(readTime(midnight, { ...draft, pm: true }, false).date?.getHours(), 12);
  assert.equal(readTime(midnight, { ...draft, pm: true, hour: '1' }, false).date?.getHours(), 13);
});

test('invalid fields prevent confirmation instead of rolling into another hour or day', () => {
  const original = new Date(2026, 0, 10);
  for (const [hour, minute, use24] of [
    ['24', '00', true], ['00', '05', false], ['13', '30', false], ['25', '75', true],
    ['1', '60', true], ['1', '', false], ['', '14', true], ['1', '-1', false], ['000', '1', true],
  ] as const) {
    assert.equal(readTime(original, { hour, minute, pm: false }, use24).date, undefined);
  }
});

test('the 24-hour dial separates hours by radius, with midnight inside noon', () => {
  assert.equal(dialValue('hour', true, 0, -0.8), 12);
  assert.equal(dialValue('hour', true, 0, -0.5), 0);
  assert.equal(dialValue('hour', true, 0.5, 0), 15);
  assert.equal(dialValue('hour', true, -0.8, 0), 9);
  assert.equal(dialValue('hour', false, 0.5, 0), 3);
  assert.equal(dialValue('hour', true, 0, 0), undefined);
});

test('minute selection resolves individual minutes clockwise and wraps past 59', () => {
  assert.equal(dialValue('minute', true, 0.54, -0.60), 7);
  assert.equal(dialValue('minute', false, -0.09, -0.8), 59);
  assert.equal(dialValue('minute', false, -0.01, -0.8), 0);
  assert.equal(dialValue('minute', true, 0, 0.5), 30);
});

test('accessible increments wrap the active field independently', () => {
  assert.equal(adjustPart('hour', false, 12, 1), 1);
  assert.equal(adjustPart('hour', false, 1, -1), 12);
  assert.equal(adjustPart('hour', true, 0, -1), 23);
  assert.equal(adjustPart('minute', true, 59, 1), 0);
});

test('a skipped hour is unavailable and editing the second occurrence of a repeated hour preserves its offset', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    const spring = new Date(2026, 2, 8, 1, 30);
    assert.equal(readTime(spring, { hour: '02', minute: '30', pm: false }, true).date, undefined);
    assert.deepEqual(readTime(spring, { hour: '03', minute: '30', pm: false }, true).date,
      new Date('2026-03-08T03:30:00-04:00'));
    const autumn = new Date('2026-11-01T01:30:00-05:00');
    const draft = timeDraft(autumn, true);
    assert.deepEqual(readTime(autumn, draft, true).date, autumn);
    assert.deepEqual(readTime(autumn, { ...draft, minute: '15' }, true).date,
      new Date('2026-11-01T01:15:00-05:00'));
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});
