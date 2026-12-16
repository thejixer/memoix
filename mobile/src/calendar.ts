import { jalaaliMonthLength, MAX_JALAALI_YEAR, toGregorian, toJalaali } from 'jalaali-js';

export const calendars = ['gregorian', 'shamsi'] as const;
export type Calendar = typeof calendars[number];
export const lastYear = { gregorian: 9999, shamsi: MAX_JALAALI_YEAR };

export function readCalendar(value: string | null): Calendar {
  return value === 'shamsi' ? 'shamsi' : 'gregorian';
}

// Months are 1-based in both calendars. Keep conversions in local civil time.
export function daysInMonth(calendar: Calendar, year: number, month: number) {
  if (calendar === 'shamsi') return jalaaliMonthLength(year, month);
  const end = new Date(0);
  end.setUTCFullYear(year, month, 0);
  return end.getUTCDate();
}

export function calendarDate(calendar: Calendar, year: number, month: number, day: number, time?: Date) {
  const date = time ? new Date(time) : new Date(2000, 0, 1, 12);
  if (calendar === 'shamsi') {
    const { gy, gm, gd } = toGregorian(year, month, day);
    date.setFullYear(gy, gm - 1, gd);
  } else {
    date.setFullYear(year, month - 1, day);
  }
  return date;
}

export function yearRange(calendar: Calendar, year: number) {
  return {
    start: calendarDate(calendar, year, 1, 1),
    end: calendarDate(calendar, year, 12, daysInMonth(calendar, year, 12)),
  };
}

const firstShamsiDay = calendarDate('shamsi', 1, 1, 1);
const lastShamsiDay = yearRange('shamsi', lastYear.shamsi).end;
firstShamsiDay.setHours(0, 0, 0, 0);
lastShamsiDay.setHours(23, 59, 59, 999);

export function calendarParts(calendar: Calendar, date: Date) {
  if (calendar === 'shamsi' && date >= firstShamsiDay && date <= lastShamsiDay) {
    const { jy, jm, jd } = toJalaali(date);
    return { calendar, year: jy, month: jm, day: jd };
  }
  return { calendar: 'gregorian' as const, year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}
