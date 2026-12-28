import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { yearRange } from '../calendar';
import { getMemoryAnalytics, MemoryAnalytics as Results } from '../database';
import { GapStats } from '../domain';
import { errorMessage, useLocale } from '../locale';
import { useTheme } from '../theme';
import { Bounds } from '../timeline';
import ActivityHeatmap, { ActivityPosition } from './ActivityHeatmap';
import { AppText } from './ui';

type Props = {
  query: string;
  bounds: Bounds;
  year: number;
  onYear: (year: number) => void;
  onView: (position: ActivityPosition) => void;
  restore?: ActivityPosition;
  reducedMotion: boolean;
  waitForSummary: boolean;
  onLayout: () => void;
};

export default function MemoryAnalytics({ query, waitForSummary, onLayout, ...activity }: Props) {
  const { calendar, formatNumber, t } = useLocale();
  const { year, bounds: { since, until } } = activity;
  const [results, setResults] = useState<Results & { year: number }>();
  const [error, setError] = useState<Error>();
  useFocusEffect(useCallback(() => {
    let active = true;
    setError(undefined);
    const timer = setTimeout(() => {
      getMemoryAnalytics(query, since, until, yearRange(calendar, year))
        .then(data => { if (active) setResults({ ...data, year }); })
        .catch(reason => { if (active) setError(reason); });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [calendar, query, since, until, year]));

  if (error) return <AppText muted>{errorMessage(error, t)}</AppText>;
  if (!results || waitForSummary) return <AppText muted>{t('timeline.updatingAnalytics')}</AppText>;
  const { stats, activityCounts } = results;
  if (!stats.count) return <AppText muted>{t('timeline.noMatches')}</AppText>;
  return (
    <View style={styles.section} onLayout={onLayout}>
      <View>
        <AppText muted>{t('timeline.total')}</AppText>
        <AppText bold accent style={styles.total}>{formatNumber(stats.count)}</AppText>
      </View>
      {stats.count > 1 ? <Gaps stats={stats} /> : <AppText muted>{t('timeline.noGaps')}</AppText>}
      <ActivityHeatmap {...activity} counts={year === results.year ? activityCounts : {}} loading={year !== results.year} />
      <Dates stats={stats} />
    </View>
  );
}

function usePanel() {
  const { theme } = useTheme();
  return [styles.panel, { backgroundColor: theme.surface },
    theme.terminal && { borderWidth: 1, borderRadius: 0, borderColor: theme.border }];
}

function Gaps({ stats }: { stats: GapStats }) {
  const { t, formatNumber } = useLocale();
  const { theme } = useTheme();
  const gap = (days: number) => t(days < 1 ? 'timeline.hours' : 'timeline.days', {
    value: formatNumber(days < 1 ? days * 24 : days, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  });
  const metric = (label: string, value: number) => (
    <View style={styles.measure}>
      <AppText muted style={styles.label}>{label}</AppText>
      <AppText bold style={styles.value}>{gap(value)}</AppText>
    </View>
  );
  return (
    <View style={usePanel()}>
      <View style={styles.row}>
        {metric(t('timeline.meanGap'), stats.mean)}
        {metric(t('timeline.medianGap'), stats.median)}
        {metric(t('expenses.deviation'), stats.standardDeviation)}
      </View>
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border }} />
      <View style={styles.row}>
        {metric(t('timeline.minGap'), stats.minimum)}
        {metric(t('timeline.maxGap'), stats.maximum)}
      </View>
    </View>
  );
}

function Dates({ stats }: { stats: GapStats }) {
  const { t, formatDate } = useLocale();
  const { theme } = useTheme();
  function row(label: string, timestamp: string) {
    const date = new Date(timestamp);
    return (
      <View style={styles.measure}>
        <AppText muted style={styles.label}>{label}</AppText>
        <View style={styles.row}>
          <AppText bold>{formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })}</AppText>
          <AppText>{formatDate(date, { hour: '2-digit', minute: '2-digit' })}</AppText>
        </View>
      </View>
    );
  }
  return (
    <View style={usePanel()}>
      {stats.firstDate && row(t(stats.count === 1 ? 'timeline.date' : 'timeline.firstMemory'), stats.firstDate)}
      {stats.count > 1 && stats.lastDate && <>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border }} />
        {row(t('timeline.lastMemory'), stats.lastDate)}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16, paddingTop: 4 },
  total: { fontSize: 34, lineHeight: 44, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  panel: { padding: 15, borderRadius: 16, gap: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  measure: { flexGrow: 1, gap: 3 },
  label: { fontSize: 12, lineHeight: 18 },
  value: { fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
});
