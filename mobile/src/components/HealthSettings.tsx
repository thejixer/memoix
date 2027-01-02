import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, Switch, View } from 'react-native';
import { AppText, Button, DateField, TextField } from './ui';
import { useTheme } from '../theme';
import { useLocale } from '../locale';
import { defaultHealthPreferences, HealthMetric, healthMetrics, validHealthTag } from '../dailyHealth';
import { healthAccess, HealthAccess, healthAvailability, HealthAvailability } from '../healthConnect';
import { getHealthPreferences, getHealthStatus, subscribeHealthPreferences, syncHealth, updateHealthPreferences } from '../healthSync';

const metricMessages = {
  sleep: 'health.sleep', naps: 'health.naps', steps: 'health.steps', distance: 'health.distance',
} as const;
const errorMessages = {
  conflict: 'health.conflict', permission: 'health.permission', unavailable: 'health.unavailable', failed: 'health.failed',
} as const;

function timeDate(time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}
function timeString(date: Date): string {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

export default function HealthSettings({ onOpen }: { onOpen: () => void }) {
  const router = useRouter();
  const { theme } = useTheme();
  const { t, formatDate } = useLocale();
  const [prefs, setPrefs] = useState(defaultHealthPreferences);
  const [tag, setTag] = useState(prefs.tag);
  const [availability, setAvailability] = useState<HealthAvailability | null>(null);
  const [access, setAccess] = useState<HealthAccess | null>(null);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getHealthStatus>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<keyof typeof errorMessages | null>(null);

  const refresh = useCallback(async () => {
    const [saved, available, state] = await Promise.all([
      getHealthPreferences(), healthAvailability(), getHealthStatus(),
    ]);
    setPrefs(saved);
    setTag(saved.tag);
    setAvailability(available);
    setStatus(state);
    setAccess(saved.enabled && available === 'available' ? await healthAccess() : null);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh).catch(() => setError('failed'));
    const unsubscribe = subscribeHealthPreferences(() => { void refresh().catch(() => setError('failed')); });
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh().catch(() => setError('failed'));
    });
    return () => { unsubscribe(); subscription.remove(); };
  }, [refresh]);

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setError(code && code in errorMessages ? code as keyof typeof errorMessages : 'failed');
    } finally {
      try { await refresh(); } catch { setError('failed'); }
      setBusy(false);
    }
  };
  const save = (next: typeof prefs, request = false) => {
    if (next.enabled && !prefs.enabled) onOpen();
    return run(async () => {
      await updateHealthPreferences(next, request);
      if (next.enabled && !prefs.enabled) await syncHealth('manual');
    });
  };
  const toggleMetric = (metric: HealthMetric, value: boolean) =>
    void save({ ...prefs, metrics: { ...prefs.metrics, [metric]: value } }, value);
  const needsAccess = !!access && ((access.backgroundSupported && !access.background) ||
    ((prefs.metrics.sleep || prefs.metrics.naps) && !access.sleep) ||
    (prefs.metrics.steps && !access.steps) || (prefs.metrics.distance && !access.distance));
  const square = theme.terminal && styles.square;
  const rowSwitch = (label: string, value: boolean, change: (value: boolean) => void, disabled = false) => (
    <View style={styles.row} key={label}>
      <AppText bold style={styles.flex}>{label}</AppText>
      <Switch accessibilityLabel={label} value={value} onValueChange={change} disabled={busy || disabled}
        trackColor={{ false: theme.border, true: theme.green }} thumbColor={theme.surface} />
    </View>
  );
  return (
    <View style={[styles.panel, square, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {rowSwitch(t('health.title'), prefs.enabled, value => void save({ ...prefs, enabled: value }, value),
        availability !== 'available' && !prefs.enabled)}
      <AppText muted>{t('health.description')}</AppText>
      {availability && availability !== 'available' ? (
        <AppText muted>{t(availability === 'unsupported' ? 'health.androidOnly' :
          availability === 'updateRequired' ? 'health.updateRequired' : 'health.unavailable')}</AppText>
      ) : null}
      {prefs.enabled ? (
        <View style={styles.group}>
          <AppText bold accent>{t('health.entry')}</AppText>
          <TextField label={t('health.tag')} value={tag} onChangeText={setTag}
            autoCapitalize="none" autoCorrect={false} editable={!busy} />
          {tag !== prefs.tag ? (
            <>
              {!validHealthTag(tag) && <AppText muted>{t('health.tagHint')}</AppText>}
              <Button title={t('common.save')} disabled={busy || !validHealthTag(tag)}
                onPress={() => void save({ ...prefs, tag })} />
            </>
          ) : null}
          <AppText muted>{t('health.preview')}</AppText>
          <AppText contentDirection="ltr">{[
            validHealthTag(tag) ? tag : prefs.tag,
            ...(prefs.metrics.sleep ? ['Sleep: 6h 00m (23:00-05:00)'] : []),
            ...(prefs.metrics.naps ? ['Naps: 4h 20m'] : []),
            ...(prefs.metrics.steps ? ['Steps: 11026'] : []),
            ...(prefs.metrics.distance ? ['Distance: 9.0 km'] : []),
          ].join('\n')}</AppText>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <AppText bold accent>{t('health.metrics')}</AppText>
          {healthMetrics.map(metric => rowSwitch(t(metricMessages[metric]), prefs.metrics[metric],
            value => toggleMetric(metric, value)))}
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <AppText bold accent>{t('health.schedule')}</AppText>
          <View style={styles.row}>
            <AppText style={styles.flex}>{t('health.sleepTime')}</AppText>
            <DateField label={t('health.sleepTime')} mode="time" value={timeDate(prefs.sleepTime)}
              onChange={date => { if (!busy) void save({ ...prefs, sleepTime: timeString(date) }); }} />
          </View>
          <View style={styles.row}>
            <AppText style={styles.flex}>{t('health.activityTime')}</AppText>
            <DateField label={t('health.activityTime')} mode="time" value={timeDate(prefs.activityTime)}
              onChange={date => { if (!busy) void save({ ...prefs, activityTime: timeString(date) }); }} />
          </View>
          <AppText muted>{t('health.scheduleHint')}</AppText>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <AppText bold accent>{t('health.status')}</AppText>
          <AppText>{t('health.lastSuccess', { date: status?.lastSuccess ?
            formatDate(new Date(status.lastSuccess), { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) :
            t('health.never') })}</AppText>
          {access && !access.backgroundSupported && <AppText muted>{t('health.backgroundUnavailable')}</AppText>}
          {needsAccess && (
            <>
              <AppText muted>{t('health.permission')}</AppText>
              <Button title={t('health.permissions')} secondary disabled={busy}
                onPress={() => void run(() => updateHealthPreferences(prefs, true))} />
            </>
          )}
          {(error || status?.lastError) ? <AppText>{t(errorMessages[(error || status!.lastError)!])}</AppText> : null}
          <Button title={busy ? t('common.wait') : t('health.syncNow')} disabled={busy || availability !== 'available'}
            onPress={() => void run(() => syncHealth('manual'))} />
          <Button title={t('health.privacyTitle')} secondary onPress={() => router.push('/health-privacy')} />
        </View>
      ) : error ? <AppText>{t(errorMessages[error])}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 14, paddingVertical: 13, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, gap: 10 },
  square: { borderRadius: 0, borderWidth: 1 },
  group: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  flex: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
});
