import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../locale';
import { useTheme } from '../theme';
import { useProfileNavigation } from '../useProfileNavigation';
import { useHealthSettings } from '../useHealthSettings';
import { enabledValues, HealthMetric, healthMetrics, mergeHealth, validHealthTag } from '../dailyHealth';
import { localDateKey } from '../domain';
import { metricAccess, openHealthPermissions } from '../healthConnect';
import { syncHealth, SyncReport } from '../healthSync';
import { AppText, Button, DateField, TextField } from './ui';
import { Divider, Icon, Picker, Section, SectionProps } from './SettingsSection';

const dialogs = { tag: 'health.tag', preview: 'health.preview', permissions: 'health.permissions', details: 'health.details' } as const;

function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const { direction } = useLocale();
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <AppText style={styles.flex}>{label}</AppText>
      {value && <AppText accent style={styles.value} numberOfLines={1}>{value}</AppText>}
      <Icon path={direction === 'rtl' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} color={theme.muted} size={17} />
    </Pressable>
  );
}

function ReportDetails({ report }: { report: SyncReport }) {
  const { t, formatDate } = useLocale();
  return (
    <>
      {report.outcome === 'empty' && <AppText muted>{t('health.emptyHint')}</AppText>}
      {report.days.map(day => (
        <View key={day.date} style={styles.details}>
          <Divider />
          <View style={styles.row}>
            <AppText bold style={styles.flex}>{formatDate(new Date(day.date + 'T12:00:00'),
              { month: 'short', day: 'numeric', year: 'numeric' })}</AppText>
            {day.write && <AppText accent>{t(`health.${day.write}`)}</AppText>}
          </View>
          {healthMetrics.map(metric => {
            const reading = day.metrics[metric];
            return reading && (
              <View key={metric} style={styles.reading}>
                <AppText muted style={styles.flex}>{t(`health.${metric}`)}</AppText>
                <AppText>{t(`health.${reading}`)}</AppText>
              </View>
            );
          })}
        </View>
      ))}
      <Divider />
      <AppText muted>{t('health.scheduleHint')}</AppText>
    </>
  );
}

export default function HealthSettings({ onOpen, ...section }: SectionProps & { onOpen: () => void }) {
  const router = useRouter();
  const openProfile = useProfileNavigation();
  const { theme } = useTheme();
  const { t, formatDate } = useLocale();
  const { prefs, availability, status, access, busy, error, run, save } = useHealthSettings();
  const [dialog, setDialog] = useState<keyof typeof dialogs>();
  const [draft, setDraft] = useState('');
  const report = status?.report;
  const lastCheck = report?.at ?? status?.lastSuccess;
  const selected = healthMetrics.filter(m => prefs.metrics[m]);
  const missing = access ? selected.filter(m => !metricAccess(access, m)) : [];
  const needsBackground = access?.backgroundSupported && !access.background;
  const available = availability === 'available';
  const reason = availability && !available ? t(availability === 'unsupported' ? 'health.androidOnly'
    : availability === 'updateRequired' ? 'health.updateRequired' : 'health.unavailable') : '';
  const failure = error ?? status?.lastError;
  const permissionLabel = missing.length ? t('health.missingAccess', { metrics: missing.map(m => t(`health.${m}`)).join(' · ') })
    : needsBackground ? t('health.manualOnly') : '';
  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const time = formatDate(date, { hour: '2-digit', minute: '2-digit' });
    return localDateKey(date) === localDateKey(new Date()) ? t('timeline.today') + ' ' + time
      : formatDate(date, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const resultLabel = report ? t(`health.${report.outcome}`) : lastCheck ? t('health.lastRun') : t('health.never');
  const summary = () => {
    if (reason) return reason;
    if (busy) return t('common.wait');
    if (error) return t(`health.${error}`);
    if (!prefs.enabled) return '';
    if (!selected.length) return t('health.selectMetric');
    const label = permissionLabel ? t('health.checkAccess') : resultLabel;
    return [t('health.count', { count: selected.length }), label, lastCheck && formatTime(lastCheck)]
      .filter(Boolean).join(' · ');
  };
  const partialFailure = report?.outcome === 'partial' && failure === 'failed'
    ? report.days.some(d => d.write === 'writeFailed') ? t('health.writeFailed') : t('health.readFailed')
    : '';
  const switchProps = { trackColor: { false: theme.border, true: theme.green }, thumbColor: theme.surface };
  const master = (
    <Switch {...switchProps} accessibilityLabel={t('health.title')} value={prefs.enabled}
      disabled={busy || !availability || (!available && !prefs.enabled)}
      onValueChange={value => {
        if (value) onOpen();
        else setDialog(undefined);
        void save({ enabled: value }, value);
      }} />
  );
  const metricSwitch = (metric: HealthMetric) => (
    <View key={metric} style={styles.metric}>
      <AppText style={styles.flex}>{t(metric === 'sleep' ? 'health.mainSleep' : `health.${metric}`)}</AppText>
      <Switch {...switchProps} accessibilityLabel={t(`health.${metric}`)} disabled={busy || !available}
        value={prefs.metrics[metric]} onValueChange={value => void save({
          metrics: { ...prefs.metrics, [metric]: value },
        }, value && metric)} />
    </View>
  );
  const schedule = (job: 'sleep' | 'activity') => {
    const key = job === 'sleep' ? 'sleepTime' : 'activityTime';
    return (
      <View style={styles.row}>
        <AppText bold style={styles.flex}>{t(`health.${job}`)}</AppText>
        <DateField mode="time" label={t(`health.${key}`)} value={new Date('2000-01-15T' + prefs[key] + ':00')}
          onChange={date => void save({ [key]: [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':') })} />
      </View>
    );
  };
  const close = () => setDialog(undefined);
  const tag = draft.trim();
  const preview = () => mergeHealth(null, [], prefs.tag, enabledValues({
    sleep: { minutes: 360, start: '2000-01-14T23:00:00', end: '2000-01-15T05:00:00' },
    naps: 260, steps: 11026, distance: 9000,
  }, prefs)).content;

  return (
    <Section {...section} name="health" title={t('health.title')} summary={summary()} control={master}
      collapsible={prefs.enabled}>
      <View style={styles.status}>
        <View style={styles.reading}>
          <AppText muted style={styles.flex}>{t('health.lastRun')}</AppText>
          <AppText bold>{lastCheck ? formatTime(lastCheck) : t('health.never')}</AppText>
        </View>
        {report?.outcome === 'partial' && <AppText bold>
          {[t('health.partial'), partialFailure].filter(Boolean).join(' · ')}
        </AppText>}
        {report && <AppText accent={report.outcome === 'imported'}>
          {report.outcome === 'imported' || report.outcome === 'partial'
            ? t('health.totals', { created: report.created, updated: report.updated, unchanged: report.unchanged })
            : t(`health.${report.outcome}`)}
        </AppText>}
        {report && status?.lastSuccess && status.lastSuccess !== report.at &&
          <AppText muted>{t('health.lastSuccess', { date: formatTime(status.lastSuccess) })}</AppText>}
        {!!reason && <AppText muted>{reason}</AppText>}
        {!selected.length && <AppText muted>{t('health.selectMetric')}</AppText>}
        {!!permissionLabel && <AppText muted>{permissionLabel}</AppText>}
        {access && !access.backgroundSupported && <AppText muted>{t('health.backgroundUnavailable')}</AppText>}
        {status?.scheduleFailed && <AppText muted>{t('health.scheduleFailed')}</AppText>}
        {failure === 'conflict' && <AppText style={{ color: theme.danger }}>{t('health.conflictHelp')}</AppText>}
        {failure === 'unavailable' && !reason && <AppText muted>{t('health.unavailable')}</AppText>}
        {error === 'failed' && report?.outcome !== 'failed' && <AppText style={{ color: theme.danger }}>{t('health.failed')}</AppText>}
      </View>
      <View style={styles.actions}>
        <Button title={busy ? t('common.wait') : t('health.syncNow')} disabled={busy || !available || !selected.length}
          style={[styles.action, { backgroundColor: theme.green + '20', borderWidth: 0 }]}
          onPress={() => void run(() => syncHealth('manual'))} />
        {!!status && (!!Object.keys(status.memoryIds).length || status.lastError === 'conflict') &&
          <Button title={t('health.view')} secondary style={styles.action} onPress={() => void openProfile(prefs.tag)} />}
      </View>
      {!!report?.days.length && <Row label={t('health.details')} onPress={() => setDialog('details')} />}
      <Divider />
      <Row label={t('health.tag')} value={prefs.tag} onPress={() => { setDraft(prefs.tag); setDialog('tag'); }} />
      <Divider />
      {schedule('sleep')}
      {metricSwitch('sleep')}
      {metricSwitch('naps')}
      <Divider />
      {schedule('activity')}
      {metricSwitch('steps')}
      {metricSwitch('distance')}
      <Divider />
      <Row label={t('health.preview')} onPress={() => setDialog('preview')} />
      <Row label={t('health.permissions')} onPress={() => setDialog('permissions')} />
      <Row label={t('health.privacyTitle')} onPress={() => router.push('/health-privacy')} />
      {dialog && <Picker title={t(dialogs[dialog])} onClose={close}>
        {dialog === 'details' && report && <ReportDetails report={report} />}
        {dialog === 'preview' && <AppText contentDirection="ltr">{preview()}</AppText>}
        {dialog === 'tag' && <>
          <TextField label="" accessibilityLabel={t('health.tag')} value={draft} onChangeText={setDraft}
            autoFocus autoCorrect={false} autoCapitalize="none" editable={!busy} />
          <AppText muted>{t(validHealthTag(tag) ? 'health.renameHint' : 'health.tagHint')}</AppText>
          {error && <AppText style={{ color: theme.danger }}>{t(error === 'conflict' ? 'health.conflictHelp' : `health.${error}`)}</AppText>}
          <Button title={t('common.save')} disabled={busy || !validHealthTag(tag) || tag === prefs.tag}
            onPress={async () => { if (await save({ tag })) close(); }} />
        </>}
        {dialog === 'permissions' && <>
          {access && <>
            {(['sleep', 'steps', 'distance', 'background'] as const).map(key => (
              <View key={key} style={styles.row}>
                <AppText style={styles.flex}>{t(`health.${key}`)}</AppText>
                <AppText accent={access[key]}>{t(access[key] ? 'health.granted' :
                  key === 'background' && !access.backgroundSupported ? 'common.notAvailable' : 'health.denied')}</AppText>
              </View>
            ))}
            <AppText muted>{t('health.sharedPermission')}</AppText>
            {(!!missing.length || needsBackground) && <Button disabled={busy} title={t('health.grant')}
              onPress={() => void save({}, true)} />}
          </>}
          {available && <Button secondary disabled={busy} title={t('health.manage')} onPress={() => void run(openHealthPermissions)} />}
          {error && <AppText style={{ color: theme.danger }}>{t(`health.${error}`)}</AppText>}
          {!!reason && <AppText muted>{reason}</AppText>}
          <AppText muted>{t('health.scheduleHint')}</AppText>
        </>}
        <Pressable accessibilityRole="button" style={styles.done} onPress={close}>
          <AppText bold accent>{t(dialog === 'tag' ? 'common.cancel' : 'common.done')}</AppText>
        </Pressable>
      </Picker>}
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  value: { maxWidth: '60%', flexShrink: 1 },
  pressed: { opacity: 0.65 },
  status: { gap: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, paddingVertical: 10, minHeight: 44 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 44 },
  metric: { flexDirection: 'row', alignItems: 'center', minHeight: 40, paddingStart: 14 },
  reading: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  details: { gap: 3 },
  done: { alignSelf: 'flex-end', justifyContent: 'center', minHeight: 44, paddingHorizontal: 10 },
});
