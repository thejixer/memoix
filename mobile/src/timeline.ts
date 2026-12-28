import { Calendar, calendarParts, yearRange } from './calendar';
import { localDateKey } from './domain';
import { expenseRange } from './expenseAnalytics';

export const periods = ['all', 'today', 'week', 'month', 'last30', 'year'] as const;
export type Period = typeof periods[number];
export type Bounds = { since: string; until: string };
export const allTime: Bounds = { since: '', until: '' };

export function periodBounds(period: Period, calendar: Calendar, weekStart: number, now = new Date()): Bounds {
  if (period === 'all') return allTime;
  if (period === 'today') return { since: localDateKey(now), until: localDateKey(now) };
  if (period === 'year') {
    const { start, end } = yearRange(calendar, calendarParts(calendar, now).year);
    return { since: localDateKey(start), until: localDateKey(end) };
  }
  return expenseRange(period, calendar, weekStart, now);
}

export function orderedBounds({ since, until }: Bounds): Bounds {
  return since && until && since > until ? { since: until, until: since } : { since, until };
}

export function markersIn(text: string) {
  return [...new Set(text.toLocaleLowerCase().match(/[#@&][\p{L}\p{N}_]+/gu) ?? [])];
}

export function inBounds(key: string, range: Bounds) {
  return (!range.since || key >= range.since) && (!range.until || key <= range.until);
}

export function initialYear(calendar: Calendar, bounds: Bounds, now = new Date()) {
  const today = localDateKey(now);
  const key = bounds.until && bounds.until < today ? bounds.until
    : bounds.since && bounds.since > today ? bounds.since : today;
  const date = calendarParts(calendar, new Date(key + 'T12:00:00'));
  return date.calendar === calendar ? date.year : calendarParts(calendar, now).year;
}

export function initialActivityDay(counts: Record<string, number>, range: Bounds, today = localDateKey(new Date())) {
  const latest = Object.keys(counts).filter(key => counts[key] > 0 && inBounds(key, range)).sort().at(-1);
  if (!latest) return undefined;
  return inBounds(today, range) ? today : latest;
}

export function activityWeeks(calendar: Calendar, year: number, weekStartsOn: number) {
  const { start, end } = yearRange(calendar, year);
  const cursor = new Date(start);
  cursor.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7));
  const weeks: (string | null)[][] = [];
  while (cursor <= end) {
    const week = Array.from({ length: 7 }, () => {
      const key = cursor >= start && cursor <= end ? localDateKey(cursor) : null;
      cursor.setDate(cursor.getDate() + 1);
      return key;
    });
    weeks.push(week);
  }
  return weeks;
}

export function stepDay(key: string, delta: number, range: Bounds) {
  const date = new Date(key + 'T12:00:00');
  date.setDate(date.getDate() + delta);
  const next = localDateKey(date);
  return inBounds(next, range) ? next : undefined;
}
