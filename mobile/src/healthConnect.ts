import { Platform } from 'react-native';
import type * as HealthConnect from 'react-native-health-connect';
import { dayBounds, HealthMetric, HealthPreferences, HealthValues, SleepSession, activityValues, sleepValues } from './dailyHealth';

export type HealthAvailability = 'available' | 'unavailable' | 'updateRequired' | 'unsupported';
export type HealthAccess = { sleep: boolean; steps: boolean; distance: boolean; background: boolean; backgroundSupported: boolean };

// Loading the native module only on Android also lets existing memories work on other platforms and in Expo Go.
async function native(): Promise<typeof HealthConnect> {
  if (Platform.OS !== 'android') throw new Error('Health Connect requires Android');
  return import('react-native-health-connect');
}

export async function healthAvailability(): Promise<HealthAvailability> {
  if (Platform.OS !== 'android') return 'unsupported';
  try {
    const hc = await native();
    const status = await hc.getSdkStatus();
    if (status === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'updateRequired';
    if (status !== hc.SdkAvailabilityStatus.SDK_AVAILABLE || !(await hc.initialize())) return 'unavailable';
    return 'available';
  } catch {
    return 'unavailable';
  }
}

export async function healthAccess(): Promise<HealthAccess> {
  const hc = await native();
  const granted = await hc.getGrantedPermissions();
  const has = (type: string) => granted.some(p => p.accessType === 'read' && p.recordType === type);
  const feature = await hc.getFeatureStatus(hc.HealthConnectFeature.READ_HEALTH_DATA_IN_BACKGROUND).catch(() => undefined);
  const backgroundSupported = feature === hc.FeatureStatus.AVAILABLE;
  return { sleep: has('SleepSession'), steps: has('Steps'), distance: has('Distance'),
    background: backgroundSupported && has('BackgroundAccessPermission'), backgroundSupported };
}

export function metricAccess(access: HealthAccess, metric: HealthMetric) {
  return access[metric === 'naps' ? 'sleep' : metric];
}

export async function requestHealthAccess(prefs: HealthPreferences, only?: HealthMetric) {
  const hc = await native();
  const access = await healthAccess();
  const permissions: Parameters<typeof hc.requestPermission>[0] = [];
  const requested = (metric: HealthMetric) => prefs.metrics[metric] && (!only || only === metric);
  if (!access.sleep && (requested('sleep') || requested('naps'))) {
    permissions.push({ accessType: 'read', recordType: 'SleepSession' });
  }
  if (!access.steps && requested('steps')) permissions.push({ accessType: 'read', recordType: 'Steps' });
  if (!access.distance && requested('distance')) permissions.push({ accessType: 'read', recordType: 'Distance' });
  if (!only && access.backgroundSupported && !access.background) {
    permissions.push({ accessType: 'read', recordType: 'BackgroundAccessPermission' });
  }
  if (permissions.length) await hc.requestPermission(permissions);
}

export async function openHealthPermissions() {
  (await native()).openHealthConnectSettings();
}

export async function readSleep(dates: string[]): Promise<Record<string, HealthValues>> {
  const hc = await native();
  const sorted = [...dates].sort();
  // Include sessions that start before the first day and end within the requested window.
  const start = dayBounds(sorted[0]).start;
  start.setDate(start.getDate() - 2);
  const end = dayBounds(sorted[sorted.length - 1]).end;
  const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
  const sessions: SleepSession[] = [];
  let pageToken: string | undefined;
  do {
    const page = await hc.readRecords('SleepSession', { timeRangeFilter, pageToken });
    sessions.push(...page.records.map(s => ({ start: s.startTime, end: s.endTime, id: s.metadata?.id })));
    pageToken = page.pageToken;
  } while (pageToken);
  return sleepValues(sessions, dates);
}

// The Android bridge substitutes zero for absent totals. A positive total is
// unambiguous even when Health Connect doesn't supply attribution metadata.
function reported(value: number | undefined, origins?: string[]) {
  return value === 0 && !origins?.length ? undefined : value;
}

export async function readActivity(date: string, metric: 'steps' | 'distance'): Promise<HealthValues> {
  const hc = await native();
  const { start, end } = dayBounds(date);
  const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
  if (metric === 'steps') {
    const result = await hc.aggregateRecord({ recordType: 'Steps', timeRangeFilter });
    return activityValues(reported(result.COUNT_TOTAL, result.dataOrigins), null);
  }
  const result = await hc.aggregateRecord({ recordType: 'Distance', timeRangeFilter });
  return activityValues(null, reported(result.DISTANCE?.inMeters, result.dataOrigins));
}
