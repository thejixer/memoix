import { normalizeDigits } from './locale';

export function timeDraft(value: Date, use24: boolean) {
  const hours = value.getHours();
  return {
    hour: use24 ? String(hours).padStart(2, '0') : String(hours % 12 || 12),
    minute: String(value.getMinutes()).padStart(2, '0'),
    pm: hours >= 12,
  };
}

type TimeDraft = ReturnType<typeof timeDraft>;

function readDigits(text: string) {
  const digits = normalizeDigits(text);
  return /^\d{1,2}$/.test(digits) ? Number(digits) : NaN;
}

export function readTime(original: Date, draft: TimeDraft, use24: boolean) {
  const hour = readDigits(draft.hour);
  const minute = readDigits(draft.minute);
  const hourValid = use24 ? hour < 24 : hour >= 1 && hour <= 12;
  const minuteValid = minute < 60;
  if (!hourValid || !minuteValid) return { hourValid, minuteValid, date: undefined };

  const hours = use24 ? hour : hour % 12 + (draft.pm ? 12 : 0);
  // Try the original offset first so a repeated hour stays on the same side of a clock change.
  const delta = (hours - original.getHours()) * 60 + minute - original.getMinutes();
  const date = new Date(original.getTime() + delta * 60_000);
  const matches = () => date.getDate() === original.getDate()
    && date.getHours() === hours && date.getMinutes() === minute;
  if (!matches()) {
    date.setTime(original.getTime());
    date.setHours(hours, minute);
  }
  // Reject skipped local times instead of silently moving the selection forward.
  return { hourValid, minuteValid, date: matches() ? date : undefined };
}

export type TimePart = 'hour' | 'minute';
export const outerRadius = 0.81;
export const innerRadius = 0.49;

// Coordinates are offsets from the center, measured in dial radii.
export function dialValue(part: TimePart, use24: boolean, x: number, y: number) {
  const radius = Math.hypot(x, y);
  if (radius < 0.25) return undefined;
  const turn = Math.atan2(x, -y) / (2 * Math.PI) + 1;
  if (part === 'minute') return Math.round(turn * 60) % 60;
  const position = Math.round(turn * 12) % 12;
  if (use24 && radius < (innerRadius + outerRadius) / 2) return position ? position + 12 : 0;
  return position || 12;
}

export function adjustPart(part: TimePart, use24: boolean, value: number, delta: number) {
  const count = part === 'minute' ? 60 : use24 ? 24 : 12;
  const next = (value + delta + count) % count;
  return count === 12 && next === 0 ? 12 : next;
}
