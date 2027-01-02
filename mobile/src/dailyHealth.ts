import { localDateKey, TextHighlight } from './domain';

export type HealthMetric = 'sleep' | 'naps' | 'steps' | 'distance';
export type HealthValues = {
  sleep?: { minutes: number; start: string; end: string };
  naps?: number;
  steps?: number;
  distance?: number;
};
export type HealthLines = Partial<Record<HealthMetric, string>>;
export type SleepSession = { start: string; end: string; id?: string };
export type HealthPreferences = {
  enabled: boolean;
  tag: string;
  metrics: Record<HealthMetric, boolean>;
  sleepTime: string;
  activityTime: string;
};

export const healthMetrics: HealthMetric[] = ['sleep', 'naps', 'steps', 'distance'];
export const metricLabels: Record<HealthMetric, string> = {
  sleep: 'Sleep', naps: 'Naps', steps: 'Steps', distance: 'Distance',
};
export const defaultHealthPreferences: HealthPreferences = {
  enabled: false, tag: '#daily_health',
  metrics: { sleep: true, naps: true, steps: true, distance: true },
  sleepTime: '14:00', activityTime: '00:30',
};

export function validHealthTag(value: string): boolean {
  return /^#[\p{L}\p{N}_]+$/u.test(value);
}

export function dayOffset(now: Date, offset: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
}

export function dayBounds(day: string): { start: Date; end: Date } {
  const start = new Date(day + 'T00:00:00');
  return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) };
}

export function jobDates(job: 'sleep' | 'activity', now: Date, manual = false): string[] {
  const offsets = job === 'sleep' ? [0, -1, -2] : manual ? [0, -1, -2, -3] : [-1, -2, -3];
  return offsets.map(offset => localDateKey(dayOffset(now, offset)));
}

export function isJobDue(time: string, lastDate: string | null, now: Date): boolean {
  const today = localDateKey(now);
  const [hours, minutes] = time.split(':').map(Number);
  return lastDate !== today && (now.getHours() * 60 + now.getMinutes()) >= hours * 60 + minutes;
}

function durationText(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  return `${Math.floor(rounded / 60)}h ${String(rounded % 60).padStart(2, '0')}m`;
}
function clock(value: string): string {
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// Prefer longer sessions when sources overlap. Stable tie-breaking makes repeated reads consistent.
export function sleepValues(sessions: SleepSession[], dates: string[]): Record<string, HealthValues> {
  const valid = sessions.map(session => ({
    ...session, startMs: Date.parse(session.start), endMs: Date.parse(session.end),
  })).filter(s => Number.isFinite(s.startMs) && s.endMs > s.startMs)
    .sort((a, b) => (b.endMs - b.startMs) - (a.endMs - a.startMs) ||
      a.startMs - b.startMs || (a.id ?? '').localeCompare(b.id ?? ''));
  const accepted: typeof valid = [];
  for (const session of valid) {
    if (!accepted.some(other => session.startMs < other.endMs && other.startMs < session.endMs)) {
      accepted.push(session);
    }
  }
  const result: Record<string, HealthValues> = {};
  for (const date of dates) {
    const daily = accepted.filter(s => localDateKey(new Date(s.endMs)) === date);
    if (!daily.length) continue;
    const main = daily[0];
    const values: HealthValues = {
      sleep: { minutes: (main.endMs - main.startMs) / 60000, start: main.start, end: main.end },
    };
    if (daily.length > 1) {
      values.naps = daily.slice(1).reduce((sum, s) => sum + s.endMs - s.startMs, 0) / 60000;
    }
    result[date] = values;
  }
  return result;
}

export function activityValues(steps: number | null | undefined, metres: number | null | undefined): HealthValues {
  const result: HealthValues = {};
  if (steps != null && Number.isFinite(steps) && steps >= 0) result.steps = steps;
  if (metres != null && Number.isFinite(metres) && metres >= 0) result.distance = metres;
  return result;
}

export function formatHealthValues(values: HealthValues): HealthLines {
  const lines: HealthLines = {};
  if (values.sleep) lines.sleep = `${durationText(values.sleep.minutes)} (${clock(values.sleep.start)}-${clock(values.sleep.end)})`;
  if (values.naps !== undefined) lines.naps = durationText(values.naps);
  if (values.steps !== undefined) lines.steps = String(Math.round(values.steps));
  if (values.distance !== undefined) lines.distance = `${(values.distance / 1000).toFixed(1)} km`;
  return lines;
}

export function enabledValues(values: HealthValues, prefs: HealthPreferences): HealthValues {
  return Object.fromEntries(healthMetrics.filter(metric => prefs.metrics[metric] && values[metric] !== undefined)
    .map(metric => [metric, values[metric]]));
}

// Apply minimal line edits so user text and its highlight offsets survive synchronization.
type Edit = { start: number; end: number; text: string };
export function applyHealthEdits(content: string, highlights: TextHighlight[], edits: Edit[]) {
  let next = content;
  let marks = highlights.map(mark => ({ ...mark }));
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    const delta = edit.text.length - (edit.end - edit.start);
    next = next.slice(0, edit.start) + edit.text + next.slice(edit.end);
    marks = marks.flatMap(mark => {
      if (mark.end <= edit.start) return [mark];
      if (mark.start >= edit.end) return [{ ...mark, start: mark.start + delta, end: mark.end + delta }];
      const pieces: TextHighlight[] = [];
      if (mark.start < edit.start) pieces.push({ ...mark, end: edit.start });
      if (mark.end > edit.end) pieces.push({ ...mark, start: edit.start + edit.text.length, end: mark.end + delta });
      return pieces;
    });
  }
  return { content: next, highlights: marks };
}

// A label by itself is not proof that Memoix owns a line. Preserve prose,
// annotations and their highlights, even when they start with a metric name.
const generatedLine: Record<HealthMetric, RegExp> = {
  sleep: /^Sleep: \d+h \d{2}m \(\d{2}:\d{2}-\d{2}:\d{2}\)$/,
  naps: /^Naps: \d+h \d{2}m$/,
  steps: /^Steps: \d+$/,
  distance: /^Distance: \d+(?:\.\d+)? km$/,
};

export function mergeHealth(content: string | null, highlights: TextHighlight[], tag: string, raw: HealthValues) {
  const values = formatHealthValues(raw);
  if (content === null) {
    return { content: [tag, ...healthMetrics.filter(m => values[m] !== undefined)
      .map(m => `${metricLabels[m]}: ${values[m]}`)].join('\n'), highlights: [] };
  }
  const edits: Edit[] = [];
  const found = new Set<HealthMetric>();
  let offset = 0;
  for (const line of content.split('\n')) {
    for (const metric of healthMetrics) {
      if (values[metric] === undefined || !generatedLine[metric].test(line)) continue;
      if (found.has(metric)) break;
      found.add(metric);
      const replacement = `${metricLabels[metric]}: ${values[metric]}`;
      if (line !== replacement) edits.push({ start: offset, end: offset + line.length, text: replacement });
      break;
    }
    offset += line.length + 1;
  }
  let merged = applyHealthEdits(content, highlights, edits);
  for (const metric of healthMetrics.filter(m => values[m] !== undefined && !found.has(m))) {
    const line = `${metricLabels[metric]}: ${values[metric]}`;
    const later = healthMetrics.slice(healthMetrics.indexOf(metric) + 1);
    const lines = merged.content.split('\n');
    let offset = 0;
    let insert = -1;
    for (const existing of lines) {
      if (later.some(m => generatedLine[m].test(existing))) { insert = offset; break; }
      offset += existing.length + 1;
    }
    const edit = insert >= 0
      ? { start: insert, end: insert, text: line + '\n' }
      : { start: merged.content.length, end: merged.content.length,
          text: (merged.content.endsWith('\n') ? '' : '\n') + line };
    merged = applyHealthEdits(merged.content, merged.highlights, [edit]);
  }
  return merged;
}

export function renameHealthTag(content: string, highlights: TextHighlight[], oldTag: string, newTag: string) {
  const edits: Edit[] = [];
  const markers = /#[\p{L}\p{N}_]+/gu;
  for (const match of content.matchAll(markers)) {
    if (match[0].toLocaleLowerCase() === oldTag.toLocaleLowerCase()) {
      edits.push({ start: match.index!, end: match.index! + match[0].length, text: newTag });
    }
  }
  return applyHealthEdits(content, highlights, edits);
}
