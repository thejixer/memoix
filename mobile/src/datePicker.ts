import { Calendar, calendarDate, calendarParts, daysInMonth, lastYear } from './calendar';

export type PickerMonth = { calendar: Calendar; year: number; month: number };

export function adjacentMonth({ calendar, year, month }: PickerMonth, step: -1 | 1): PickerMonth | null {
  const next = month + step;
  const nextYear = next < 1 || next > 12 ? year + step : year;
  if (nextYear < 1 || nextYear > lastYear[calendar]) return null;
  return { calendar, year: nextYear, month: (next + 11) % 12 + 1 };
}

export function pickerWeeks(
  { calendar, year, month }: PickerMonth,
  weekStartsOn: number,
  selected: Date,
  today: Date,
) {
  const first = calendarDate(calendar, year, month, 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const count = daysInMonth(calendar, year, month);
  function visibleDay(date: Date) {
    const parts = calendarParts(calendar, date);
    return parts.calendar === calendar && parts.year === year && parts.month === month ? parts.day : null;
  }
  const picked = visibleDay(selected);
  const current = visibleDay(today);

  // Empty slots reserve the same space as dates, including completely empty weeks.
  return Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = row * 7 + column - offset + 1;
      if (day < 1 || day > count) return null;
      return { day, selected: day === picked, today: day === current };
    }),
  );
}

export function todayWithTime(value: Date, now: Date) {
  return calendarDate('gregorian', now.getFullYear(), now.getMonth() + 1, now.getDate(), value);
}
