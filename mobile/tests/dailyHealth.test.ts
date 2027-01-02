/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityValues, dayBounds, defaultHealthPreferences, enabledValues, formatHealthValues, isJobDue, jobDates,
  mergeHealth, renameHealthTag, sleepValues, validHealthTag,
} from '../src/dailyHealth';
import { localDateKey } from '../src/domain';

const local = (day: string, time: string) => new Date(day + 'T' + time + ':00').toISOString();

test('sleep belongs to its ending date and remaining sessions are combined without times', () => {
  const sessions = [
    { start: local('2026-12-04', '23:00'), end: local('2026-12-05', '05:00') },
    { start: local('2026-12-05', '12:00'), end: local('2026-12-05', '13:20') },
    { start: local('2026-12-05', '14:00'), end: local('2026-12-05', '16:00') },
    { start: local('2026-12-05', '17:00'), end: local('2026-12-05', '18:00') },
  ];
  const values = sleepValues(sessions, ['2026-12-04', '2026-12-05']);
  assert.equal(values['2026-12-04'], undefined);
  assert.deepEqual(formatHealthValues(values['2026-12-05']), { sleep: '6h 00m (23:00-05:00)', naps: '4h 20m' });
});

test('overlapping records are not counted twice and input order does not matter', () => {
  const sessions = [
    { start: local('2026-12-05', '00:00'), end: local('2026-12-05', '06:00'), id: 'a' },
    { start: local('2026-12-05', '00:30'), end: local('2026-12-05', '06:00'), id: 'b' },
    { start: local('2026-12-05', '13:00'), end: local('2026-12-05', '14:00'), id: 'c' },
    { start: local('2026-12-05', '13:00'), end: local('2026-12-05', '14:00'), id: 'd' },
  ];
  const result = sleepValues(sessions, ['2026-12-05']);
  assert.deepEqual(formatHealthValues(result['2026-12-05']), { sleep: '6h 00m (00:00-06:00)', naps: '1h 00m' });
  assert.deepEqual(sleepValues([...sessions].reverse(), ['2026-12-05']), result);
});

test('date windows use local calendar days and manual activity includes today', () => {
  const now = new Date(2027, 0, 2, 0, 35);
  assert.deepEqual(jobDates('sleep', now), ['2027-01-02', '2027-01-01', '2026-12-31']);
  assert.deepEqual(jobDates('activity', now), ['2027-01-01', '2026-12-31', '2026-12-30']);
  assert.deepEqual(jobDates('activity', now, true), ['2027-01-02', '2027-01-01', '2026-12-31', '2026-12-30']);
  const { start, end } = dayBounds('2026-03-29');
  assert.equal(start.getHours(), 0);
  assert.equal(end.getHours(), 0);
  assert.equal(localDateKey(end), '2026-03-30');
});

test('late jobs run once per local date', () => {
  assert.equal(isJobDue('14:00', null, new Date(2026, 11, 5, 13, 59)), false);
  assert.equal(isJobDue('14:00', '2026-12-04', new Date(2026, 11, 5, 18)), true);
  assert.equal(isJobDue('14:00', '2026-12-05', new Date(2026, 11, 5, 23)), false);
  assert.equal(isJobDue('00:30', null, new Date(2026, 11, 5, 0, 45)), true);
});

test('missing values stay absent and real zero is retained', () => {
  assert.deepEqual(activityValues(null, undefined), {});
  assert.deepEqual(formatHealthValues(activityValues(0, 0)), { steps: '0', distance: '0.0 km' });
  assert.deepEqual(formatHealthValues(activityValues(11026, 9000)), { steps: '11026', distance: '9.0 km' });
  const prefs = { ...defaultHealthPreferences, metrics: { ...defaultHealthPreferences.metrics, steps: false } };
  assert.deepEqual(enabledValues({ steps: 0, distance: 9000 }, prefs), { distance: 9000 });
});

test('independent jobs merge idempotently and preserve user text and missing values', () => {
  const activity = mergeHealth(null, [], '#daily_health', { steps: 11026, distance: 9000 });
  const original = activity.content + '\nFelt rested @Sam';
  const sleep = { sleep: { minutes: 360, start: local('2026-12-04', '23:00'), end: local('2026-12-05', '05:00') }, naps: 260 };
  const merged = mergeHealth(original, [], '#daily_health', sleep);
  assert.equal(merged.content, '#daily_health\nSleep: 6h 00m (23:00-05:00)\nNaps: 4h 20m\nSteps: 11026\nDistance: 9.0 km\nFelt rested @Sam');
  assert.equal(mergeHealth(merged.content, [], '#daily_health', sleep).content, merged.content);
  assert.equal(mergeHealth(merged.content, [], '#daily_health', {}).content, merged.content);
  assert.match(mergeHealth(merged.content, [], '#daily_health', { steps: 12000 }).content, /Steps: 12000/);
});

test('edits and tag renames retain highlights on user text and avoid similar tags', () => {
  const content = '#daily_health\nSteps: 1\nNotes #daily_health_extra';
  const start = content.indexOf('Notes');
  const highlights = [{ start, end: start + 5, color: '#FF0000' }];
  const merged = mergeHealth(content, highlights, '#daily_health', { steps: 12345 });
  assert.equal(merged.content.slice(merged.highlights[0].start, merged.highlights[0].end), 'Notes');
  const renamed = renameHealthTag(merged.content, merged.highlights, '#daily_health', '#سلامت');
  assert.match(renamed.content, /^#سلامت\n/);
  assert.match(renamed.content, /#daily_health_extra$/);
  assert.equal(renamed.content.slice(renamed.highlights[0].start, renamed.highlights[0].end), 'Notes');
  assert.equal(validHealthTag('#سلامت'), true);
  assert.equal(validHealthTag('#bad tag'), false);
});
