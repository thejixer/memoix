import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { getAppSetting, MemoryWriter, withMemoryTransaction } from './database';
import { localDateKey } from './domain';
import {
  defaultHealthPreferences, HealthMetric, HealthPreferences, healthMetrics, HealthValues, isJobDue,
  jobDates, mergeHealth, renameHealthTag, validHealthTag,
} from './dailyHealth';
import {
  healthAccess, HealthAccess, healthAvailability, metricAccess, readActivity, readSleep, requestHealthAccess,
} from './healthConnect';

const PREFS = 'health_sync_preferences';
const STATE = 'health_sync_state';
export const HEALTH_TASK = 'memoix-health-sync';
type SyncError = 'conflict' | 'permission' | 'unavailable' | 'failed';
type Reading = 'found' | 'missing' | 'denied' | 'readFailed';
type DayResult = {
  date: string;
  metrics: Partial<Record<HealthMetric, Reading>>;
  write?: 'created' | 'updated' | 'unchanged' | 'conflict' | 'writeFailed';
};
export type SyncReport = {
  at: string;
  outcome: 'empty' | 'unchanged' | 'imported' | 'partial' | 'failed';
  days: DayResult[];
  created: number;
  updated: number;
  unchanged: number;
};
type SyncState = {
  memoryIds: Record<string, number>;
  lastSuccess: string | null;
  lastError: SyncError | null;
  sleepDate: string | null;
  activityDate: string | null;
  report?: SyncReport;
  scheduleFailed?: boolean;
};

function parsePreferences(value: string | null): HealthPreferences {
  const raw = parseObject(value);
  const time = (s: unknown, fallback: string) => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : fallback;
  const metrics = { ...defaultHealthPreferences.metrics };
  for (const metric of healthMetrics) {
    if (typeof raw.metrics?.[metric] === 'boolean') metrics[metric] = raw.metrics[metric];
  }
  return {
    enabled: raw.enabled === true,
    tag: typeof raw.tag === 'string' && validHealthTag(raw.tag) ? raw.tag : defaultHealthPreferences.tag,
    metrics,
    sleepTime: time(raw.sleepTime, defaultHealthPreferences.sleepTime),
    activityTime: time(raw.activityTime, defaultHealthPreferences.activityTime),
  };
}

function parseObject(value: string | null) {
  try { return JSON.parse(value ?? '{}') ?? {}; } catch { return {}; }
}

function validInstant(value: unknown) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

// Backups may predate reports. Only pass known translation keys and valid dates to Settings.
function validReport(report: SyncReport | undefined): report is SyncReport {
  return !!report && validInstant(report.at) &&
    ['empty', 'unchanged', 'imported', 'partial', 'failed'].includes(report.outcome) &&
    [report.created, report.updated, report.unchanged].every(n => Number.isSafeInteger(n) && n >= 0) &&
    Array.isArray(report.days) && report.days.every(day =>
      typeof day?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && validInstant(day.date) &&
      (day.write === undefined || ['created', 'updated', 'unchanged', 'conflict', 'writeFailed'].includes(day.write)) &&
      !!day.metrics && typeof day.metrics === 'object' &&
      Object.values(day.metrics).every(value => ['found', 'missing', 'denied', 'readFailed'].includes(value)));
}

function parseState(value: string | null): SyncState {
  const raw = parseObject(value);
  const memoryIds: Record<string, number> = {};
  for (const [date, id] of Object.entries(raw.memoryIds ?? {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && typeof id === 'number' && Number.isSafeInteger(id) && id > 0) memoryIds[date] = id;
  }
  const report = raw.report;
  return {
    memoryIds, lastSuccess: validInstant(raw.lastSuccess) ? raw.lastSuccess : null,
    lastError: ['conflict', 'permission', 'unavailable', 'failed'].includes(raw.lastError) ? raw.lastError : null,
    sleepDate: raw.sleepDate ?? null, activityDate: raw.activityDate ?? null,
    report: validReport(report) ? report : undefined,
    scheduleFailed: raw.scheduleFailed === true,
  };
}

export async function getHealthPreferences() { return parsePreferences(await getAppSetting(PREFS)); }
export async function getHealthStatus() { return parseState(await getAppSetting(STATE)); }

const listeners = new Set<() => void>();
const statusListeners = new Set<() => void>();
export function subscribeHealthPreferences(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function subscribeHealthStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => { statusListeners.delete(listener); };
}
export function notifyHealthPreferencesChanged() {
  for (const listener of listeners) listener();
}
function notifyStatus() {
  for (const listener of statusListeners) listener();
}

// Keep Health Connect reads outside SQLite transactions. Serialize foreground,
// background and restore requests within this JS runtime.
let pending: Promise<unknown> = Promise.resolve();
export function withHealthSyncPaused<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation, operation);
  pending = result.catch(() => undefined);
  return result;
}

class HealthSyncError extends Error {
  constructor(readonly code: SyncError) { super(code); }
}

async function updateState(change: (state: SyncState) => void) {
  await withMemoryTransaction(async writer => {
    const state = parseState(await writer.getSetting(STATE));
    change(state);
    await writer.setSetting(STATE, JSON.stringify(state));
  });
  notifyStatus();
}

async function mergeDate(date: string, prefs: HealthPreferences, values: HealthValues) {
  return withMemoryTransaction(async writer => {
    const current = parsePreferences(await writer.getSetting(PREFS));
    if (!current.enabled || current.tag !== prefs.tag) throw new HealthSyncError('conflict');
    const found = await writer.byTagAndDay(prefs.tag, date);
    if (found.length > 1 || (found[0] && found[0].type !== 'memo')) return 'conflict' as const;
    const memory = found[0];
    const merged = mergeHealth(memory?.content ?? null, memory?.highlights ?? [], prefs.tag, values);
    const changed = merged.content !== memory?.content;
    const id = changed ? await writer.save({
      ...merged, id: memory?.id, type: 'memo', amount: null,
      occurredAt: memory?.occurredAt ?? new Date(date + 'T12:00:00').toISOString(),
    }) : memory.id;
    const state = parseState(await writer.getSetting(STATE));
    if (state.memoryIds[date] !== id) {
      state.memoryIds[date] = id;
      await writer.setSetting(STATE, JSON.stringify(state));
    }
    if (!memory) return 'created' as const;
    return changed ? 'updated' as const : 'unchanged' as const;
  });
}

async function renameTracked(writer: MemoryWriter, oldTag: string, tag: string) {
  const state = parseState(await writer.getSetting(STATE));
  for (const [date, id] of Object.entries(state.memoryIds)) {
    const memory = await writer.byId(id);
    if (!memory || memory.type !== 'memo' || localDateKey(memory.occurredAt) !== date ||
        !memory.tags.some(t => t.toLocaleLowerCase() === oldTag.slice(1).toLocaleLowerCase())) continue;
    if ((await writer.byTagAndDay(tag, date)).some(target => target.id !== id)) throw new HealthSyncError('conflict');
    await writer.save({ ...memory, ...renameHealthTag(memory.content, memory.highlights, oldTag, tag) });
  }
}

// Startup, restore and foreground checks never open permission dialogs.
async function reconcile(prefs: HealthPreferences) {
  if (Platform.OS !== 'android') return false;
  let ready = false;
  let failed = false;
  try {
    if (prefs.enabled && await healthAvailability() === 'available') {
      const access = await healthAccess();
      ready = access.background && healthMetrics.some(m => prefs.metrics[m] && metricAccess(access, m));
    }
    const registered = await TaskManager.isTaskRegisteredAsync(HEALTH_TASK);
    if (ready && !registered) await BackgroundTask.registerTaskAsync(HEALTH_TASK, { minimumInterval: 15 });
    if (!ready && registered) await BackgroundTask.unregisterTaskAsync(HEALTH_TASK);
  } catch { failed = true; }
  if ((await getHealthStatus()).scheduleFailed !== failed) {
    await updateState(state => { state.scheduleFailed = failed; });
  }
  return ready;
}

export function reconcileHealthSchedule() {
  return withHealthSyncPaused(async () => reconcile(await getHealthPreferences()));
}

export function updateHealthPreferences(next: HealthPreferences, request: boolean | HealthMetric = false) {
  return withHealthSyncPaused(async () => {
    if (!validHealthTag(next.tag)) throw new HealthSyncError('conflict');
    if (next.enabled && request) {
      if (await healthAvailability() !== 'available') throw new HealthSyncError('unavailable');
      await requestHealthAccess(next, request === true ? undefined : request);
    }
    await withMemoryTransaction(async writer => {
      const old = parsePreferences(await writer.getSetting(PREFS));
      if (old.tag !== next.tag) await renameTracked(writer, old.tag, next.tag);
      await writer.setSetting(PREFS, JSON.stringify(next));
    });
    await reconcile(next);
    notifyHealthPreferencesChanged();
    return next;
  });
}

const jobs = [
  { name: 'sleep', time: 'sleepTime', last: 'sleepDate', metrics: ['sleep', 'naps'] },
  { name: 'activity', time: 'activityTime', last: 'activityDate', metrics: ['steps', 'distance'] },
] as const;

type Job = typeof jobs[number];

async function importDays(due: Job[], prefs: HealthPreferences, access: HealthAccess,
  now: Date, manual: boolean, report: SyncReport) {
  const byDate = new Map<string, { result: DayResult; values: HealthValues }>();
  for (const job of due) {
    const dates = jobDates(job.name, now, manual);
    const metrics = job.metrics.filter(m => prefs.metrics[m]);
    // Sleep and naps share a single paged session read.
    const sessions = job.name === 'sleep' && access.sleep
      ? await readSleep(dates).catch(() => null) : null;
    for (const date of dates) {
      let day = byDate.get(date);
      if (!day) {
        day = { result: { date, metrics: {} }, values: {} };
        byDate.set(date, day);
        report.days.push(day.result);
      }
      const readings = day.result.metrics;
      for (const metric of metrics) {
        if (!metricAccess(access, metric)) {
          readings[metric] = 'denied';
          continue;
        }
        const values = metric === 'steps' || metric === 'distance'
          ? await readActivity(date, metric).catch(() => null)
          : sessions && (sessions[date] ?? {});
        if (!values) readings[metric] = 'readFailed';
        else if (values[metric] === undefined) readings[metric] = 'missing';
        else {
          readings[metric] = 'found';
          Object.assign(day.values, { [metric]: values[metric] });
        }
      }
    }
  }
  // Save once per local day. Keep raw measurements out of the persisted report.
  for (const { result, values } of byDate.values()) {
    if (!Object.keys(values).length) continue;
    result.write = await mergeDate(result.date, prefs, values).catch(() => 'writeFailed' as const);
    if (result.write !== 'conflict' && result.write !== 'writeFailed') report[result.write]++;
  }
}

export function syncHealth(mode: 'manual' | 'scheduled') {
  return withHealthSyncPaused(async () => {
    const prefs = await getHealthPreferences();
    if (!prefs.enabled || Platform.OS !== 'android') return;
    const state = await getHealthStatus();
    const now = new Date();
    const manual = mode === 'manual';
    const due = jobs.filter(job => job.metrics.some(m => prefs.metrics[m]) &&
      (manual || isJobDue(prefs[job.time], state[job.last], now)));
    if (!due.length) return;
    const report: SyncReport = {
      at: now.toISOString(), days: [], created: 0, updated: 0, unchanged: 0, outcome: 'failed',
    };
    try {
      if (await healthAvailability() !== 'available') throw new HealthSyncError('unavailable');
      const access = await healthAccess();
      if (!manual && !access.background) throw new HealthSyncError('permission');
      await importDays(due, prefs, access, now, manual, report);
      const readings = report.days.flatMap(day => Object.values(day.metrics));
      const error = report.days.some(d => d.write === 'conflict') ? 'conflict'
        : readings.includes('readFailed') || report.days.some(d => d.write === 'writeFailed') ? 'failed'
        : readings.includes('denied') ? 'permission' : null;
      const changes = report.created + report.updated;
      const matched = changes + report.unchanged;
      report.outcome = error ? matched ? 'partial' : 'failed'
        : changes ? 'imported' : matched ? 'unchanged' : 'empty';
      await updateState(current => {
        current.report = report;
        current.lastError = error;
        // Earlier versions also recorded empty reads as successes.
        if (!error && matched) current.lastSuccess = report.at;
        else if (!state.report) current.lastSuccess = null;
        for (const job of due) {
          if (!isJobDue(prefs[job.time], current[job.last], now)) continue;
          const incomplete = report.days.some(day => job.metrics.some(m =>
            day.metrics[m] === 'readFailed' || day.metrics[m] === 'denied' ||
            (day.metrics[m] === 'found' && (day.write === 'conflict' || day.write === 'writeFailed'))));
          if (!incomplete) current[job.last] = localDateKey(now);
        }
      });
      return report;
    } catch (error) {
      await updateState(current => {
        current.report = { ...report, outcome: 'failed' };
        current.lastError = error instanceof HealthSyncError ? error.code : 'failed';
      });
      throw error;
    }
  });
}
