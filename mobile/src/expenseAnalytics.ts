import { Calendar, calendarDate, calendarParts, daysInMonth } from './calendar';
import { DayTotal, localDateKey } from './domain';

export type ExpensePreset = 'week' | 'month' | 'last30';

export function expenseRange(preset: ExpensePreset, calendar: Calendar, weekStartsOn: number, now = new Date()) {
  if (preset === 'month') {
    const { year, month } = calendarParts(calendar, now);
    return {
      since: localDateKey(calendarDate(calendar, year, month, 1)),
      until: localDateKey(calendarDate(calendar, year, month, daysInMonth(calendar, year, month))),
    };
  }
  const since = new Date(now);
  since.setHours(12, 0, 0, 0);
  const offset = preset === 'week' ? (since.getDay() - weekStartsOn + 7) % 7 : 29;
  since.setDate(since.getDate() - offset);
  const until = new Date(since);
  until.setDate(until.getDate() + (preset === 'week' ? 6 : 29));
  return { since: localDateKey(since), until: localDateKey(until) };
}

export function initialExpenseDay(days: DayTotal[], today = localDateKey(new Date())) {
  return days.find(day => day.date === today) ?? days[days.length - 1];
}

export function dailyStatistics(days: DayTotal[]) {
  const amounts = days.map(day => day.total).sort((a, b) => a - b);
  const count = amounts.length;
  const mean = count ? days.reduce((sum, day) => sum + day.total, 0) / count : 0;
  const middle = Math.floor(count / 2);
  const median = !count ? 0 : count % 2 ? amounts[middle] : (amounts[middle - 1] + amounts[middle]) / 2;
  const variance = count ? days.reduce((sum, day) => sum + (day.total - mean) ** 2, 0) / count : 0;
  return {
    mean,
    median,
    standardDeviation: Math.sqrt(variance),
    highest: days.find(day => day.total === amounts[count - 1]),
    lowest: days.find(day => day.total === amounts[0]),
  };
}

export function chartDayIndex(x: number, width: number, count: number) {
  const fraction = Math.max(0, Math.min(1, x / Math.max(1, width)));
  return Math.round(fraction * (count - 1));
}
