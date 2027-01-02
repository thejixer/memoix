import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import { getAppSetting, getMemoryById, getMemoryPage, saveMemory, setAppSetting } from './database';
import { localDateKey, Memory } from './domain';
import {
  defaultHealthPreferences, enabledValues, HealthPreferences, healthMetrics, HealthValues, isJobDue,
  jobDates, mergeHealth, renameHealthTag, validHealthTag,
} from './dailyHealth';
import { healthAccess, healthAvailability, readActivity, readSleep, requestHealthAccess } from './healthConnect';

const PREFS = 'health_sync_preferences';
const STATE = 'health_sync_state';
export const HEALTH_TASK = 'memoix-health-sync';
type SyncError = 'conflict' | 'permission' | 'unavailable' | 'failed' | null;
type SyncState = {
  memoryIds: Record<string, number>;
  lastSuccess: string | null;
  lastError: SyncError;
  sleepDate: string | null;
  activityDate: string | null;
};
const emptyState = (): SyncState => ({ memoryIds: {}, lastSuccess: null, lastError: null, sleepDate: null, activityDate: null });

export async function getHealthPreferences(): Promise<HealthPreferences> {
  try {
    const raw = JSON.parse((await getAppSetting(PREFS)) ?? '{}');
    const time = (s: unknown, fallback: string) => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : fallback;
    return {
      enabled: raw.enabled === true,
      tag: typeof raw.tag === 'string' && validHealthTag(raw.tag) ? raw.tag : defaultHealthPreferences.tag,
      metrics: Object.fromEntries(healthMetrics.map(m => [m, typeof raw.metrics?.[m] === 'boolean' ? raw.metrics[m] : true])) as HealthPreferences['metrics'],
      sleepTime: time(raw.sleepTime, defaultHealthPreferences.sleepTime),
      activityTime: time(raw.activityTime, defaultHealthPreferences.activityTime),
    };
  } catch { return { ...defaultHealthPreferences, metrics: { ...defaultHealthPreferences.metrics } }; }
}
export async function getHealthStatus(): Promise<SyncState> {
  try {
    const raw = JSON.parse((await getAppSetting(STATE)) ?? '{}');
    const ids: Record<string, number> = {};
    for (const [date, id] of Object.entries(raw.memoryIds ?? {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && typeof id === 'number' && Number.isSafeInteger(id) && id > 0) ids[date] = id;
    }
    return { ...emptyState(), ...raw, memoryIds: ids };
  } catch { return emptyState(); }
}
const saveState = (state: SyncState) => setAppSetting(STATE, JSON.stringify(state));
const listeners = new Set<() => void>();
export function subscribeHealthPreferences(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function notifyHealthPreferencesChanged() {
  for (const listener of listeners) listener();
}
const savePreferences = async (prefs: HealthPreferences) => {
  await setAppSetting(PREFS, JSON.stringify(prefs));
  notifyHealthPreferencesChanged();
};

// Serialize manual sync, background work and settings changes within the JS runtime.
let pending: Promise<unknown> = Promise.resolve();
export function withHealthSyncPaused<T>(operation: () => Promise<T>): Promise<T> {
  return serial(operation);
}
function serial<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation, operation);
  pending = result.catch(() => undefined);
  return result;
}

async function findMatches(tag: string, date: string): Promise<Memory[]> {
  return (await getMemoryPage(tag, date, date, 2, 0)).items;
}
function matches(memory: Memory | null, tag: string, date: string): memory is Memory {
  return !!memory && memory.type === 'memo' && localDateKey(memory.occurredAt) === date &&
    memory.tags.some(t => t.toLocaleLowerCase() === tag.slice(1).toLocaleLowerCase());
}
class HealthSyncError extends Error {
  constructor(readonly code: Exclude<SyncError, null>) { super(code); }
}

async function mergeDate(date: string, tag: string, values: HealthValues, state: SyncState) {
  if (!Object.keys(values).length) return;
  const found = await findMatches(tag, date);
  if (found.length > 1 || (found[0] && found[0].type !== 'memo')) throw new HealthSyncError('conflict');
  const memory = found[0];
  const merged = mergeHealth(memory?.content ?? null, memory?.highlights ?? [], tag, values);
  let id = memory?.id;
  if (!memory || merged.content !== memory.content) {
    id = await saveMemory({
      id, type: 'memo', amount: null, content: merged.content, highlights: merged.highlights,
      occurredAt: memory?.occurredAt ?? new Date(date + 'T12:00:00').toISOString(),
    });
  }
  if (id && state.memoryIds[date] !== id) {
    state.memoryIds[date] = id;
    await saveState(state);
  }
}

async function register(enabled: boolean) {
  if (Platform.OS !== 'android') return;
  const TaskManager = await import('expo-task-manager');
  const registered = await TaskManager.isTaskRegisteredAsync(HEALTH_TASK);
  if (enabled && !registered) await BackgroundTask.registerTaskAsync(HEALTH_TASK, { minimumInterval: 15 });
  else if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(HEALTH_TASK);
}

// Called at startup, after restore and when the app returns to the foreground. Never requests permissions.
export function reconcileHealthSchedule(): Promise<void> {
  return serial(async () => {
    if (Platform.OS !== 'android') return;
    const prefs = await getHealthPreferences();
    let ready = false;
    if (prefs.enabled && await healthAvailability() === 'available') {
      const access = await healthAccess();
      ready = access.background && (((prefs.metrics.sleep || prefs.metrics.naps) && access.sleep) ||
        (prefs.metrics.steps && access.steps) || (prefs.metrics.distance && access.distance));
    }
    try { await register(ready); } catch { /* Native background tasks are unavailable in Expo Go. */ }
  });
}

export function updateHealthPreferences(next: HealthPreferences, requestAccess = false): Promise<HealthPreferences> {
  return serial(async () => {
    const old = await getHealthPreferences();
    if (!validHealthTag(next.tag)) throw new HealthSyncError('conflict');
    if (next.enabled && requestAccess) {
      if (await healthAvailability() !== 'available') throw new HealthSyncError('unavailable');
      await requestHealthAccess(next);
    }
    if (old.tag !== next.tag) {
      const state = await getHealthStatus();
      const changes: Memory[] = [];
      for (const [date, id] of Object.entries(state.memoryIds)) {
        const memory = await getMemoryById(id);
        if (!matches(memory, old.tag, date)) continue;
        const targets = await findMatches(next.tag, date);
        if (targets.some(target => target.id !== id)) throw new HealthSyncError('conflict');
        changes.push(memory);
      }
      for (const memory of changes) {
        const renamed = renameHealthTag(memory.content, memory.highlights, old.tag, next.tag);
        await saveMemory({ ...memory, ...renamed });
      }
    }
    await savePreferences(next);
    if (!next.enabled) {
      try { await register(false); } catch { /* No native registration to remove. */ }
    } else {
      const access = await healthAccess();
      const ready = access.background && (((next.metrics.sleep || next.metrics.naps) && access.sleep) ||
        (next.metrics.steps && access.steps) || (next.metrics.distance && access.distance));
      try { await register(ready); } catch {
        const state = await getHealthStatus();
        state.lastError = 'unavailable';
        await saveState(state);
      }
    }
    return next;
  });
}

export function syncHealth(mode: 'manual' | 'scheduled'): Promise<void> {
  return serial(async () => {
    const prefs = await getHealthPreferences();
    if (!prefs.enabled) return;
    const state = await getHealthStatus();
    try {
      if (await healthAvailability() !== 'available') throw new HealthSyncError('unavailable');
      const access = await healthAccess();
      if (mode === 'scheduled' && !access.background) throw new HealthSyncError('permission');
      const allowed: HealthPreferences = { ...prefs, metrics: {
        sleep: prefs.metrics.sleep && access.sleep, naps: prefs.metrics.naps && access.sleep,
        steps: prefs.metrics.steps && access.steps, distance: prefs.metrics.distance && access.distance,
      } };
      const missingPermission = healthMetrics.some(m => prefs.metrics[m] && !allowed.metrics[m]);
      const now = new Date();
      const today = localDateKey(now);
      const jobs = (['sleep', 'activity'] as const).filter(job =>
        (mode === 'manual' || isJobDue(job === 'sleep' ? prefs.sleepTime : prefs.activityTime,
          job === 'sleep' ? state.sleepDate : state.activityDate, now)) &&
        (job === 'sleep' ? allowed.metrics.sleep || allowed.metrics.naps : allowed.metrics.steps || allowed.metrics.distance));
      if (!jobs.length) {
        if (missingPermission) throw new HealthSyncError('permission');
        return;
      }
      let failed: SyncError = null;
      for (const job of jobs) {
        try {
          const dates = jobDates(job, now, mode === 'manual');
          const sleep = job === 'sleep' ? await readSleep(dates) : {};
          for (const date of dates) {
            const values = job === 'sleep' ? sleep[date] ?? {} : await readActivity(date, allowed);
            await mergeDate(date, prefs.tag, enabledValues(values, allowed), state);
          }
          if (mode === 'scheduled') {
            if (job === 'sleep') state.sleepDate = today;
            else state.activityDate = today;
          }
        } catch (error) {
          failed = error instanceof HealthSyncError ? error.code : 'failed';
        }
      }
      state.lastError = failed ?? (missingPermission ? 'permission' : null);
      if (!failed) state.lastSuccess = new Date().toISOString();
      await saveState(state);
      if (failed) throw new HealthSyncError(failed);
    } catch (error) {
      state.lastError = error instanceof HealthSyncError ? error.code : 'failed';
      await saveState(state);
      throw error;
    }
  });
}
