import { Platform } from 'react-native';
import type * as HealthConnect from 'react-native-health-connect';
import { dayBounds, HealthPreferences, HealthValues, SleepSession, activityValues, sleepValues } from './dailyHealth';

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
  const backgroundSupported = await hc.getFeatureStatus(hc.HealthConnectFeature.READ_HEALTH_DATA_IN_BACKGROUND) === hc.FeatureStatus.AVAILABLE;
  return { sleep: has('SleepSession'), steps: has('Steps'), distance: has('Distance'),
    background: backgroundSupported && has('BackgroundAccessPermission'), backgroundSupported };
}

export async function requestHealthAccess(prefs: HealthPreferences): Promise<HealthAccess> {
  const hc = await native();
  const permissions: Parameters<typeof hc.requestPermission>[0] = [];
  if (prefs.metrics.sleep || prefs.metrics.naps) permissions.push({ accessType: 'read', recordType: 'SleepSession' });
  if (prefs.metrics.steps) permissions.push({ accessType: 'read', recordType: 'Steps' });
  if (prefs.metrics.distance) permissions.push({ accessType: 'read', recordType: 'Distance' });
  if (await hc.getFeatureStatus(hc.HealthConnectFeature.READ_HEALTH_DATA_IN_BACKGROUND) === hc.FeatureStatus.AVAILABLE) {
    permissions.push({ accessType: 'read', recordType: 'BackgroundAccessPermission' });
  }
  if (permissions.length) await hc.requestPermission(permissions);
  return healthAccess();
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

export async function readActivity(date: string, prefs: HealthPreferences): Promise<HealthValues> {
  const hc = await native();
  const { start, end } = dayBounds(date);
  const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
  const steps = prefs.metrics.steps ? await hc.aggregateRecord({ recordType: 'Steps', timeRangeFilter }) : null;
  const distance = prefs.metrics.distance ? await hc.aggregateRecord({ recordType: 'Distance', timeRangeFilter }) : null;
  return activityValues(steps?.dataOrigins.length ? steps.COUNT_TOTAL : null,
    distance?.dataOrigins.length ? distance.DISTANCE?.inMeters : null);
}
