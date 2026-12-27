import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { DailyLineChart, useChartGuides } from '../components/ExpenseCharts';
import { AppText, DateFilterField, Page } from '../components/ui';
import { ExpenseAnalytics, getExpenseAnalytics, getExpensesOnDate } from '../database';
import { DayTotal, Memory } from '../domain';
import { dailyStatistics, ExpensePreset, expenseRange, initialExpenseDay } from '../expenseAnalytics';
import { errorMessage, useLocale } from '../locale';
import { useTheme } from '../theme';

const EXPENSES_BATCH_SIZE = 40;
const periods = ['week', 'month', 'last30', 'custom'] as const;
type Range = { preset: ExpensePreset | 'custom'; since: string; until: string };

function localDay(key: string) {
  return new Date(`${key}T12:00:00`);
}

export default function ExpenseAnalyticsScreen() {
  const { calendar, formatDate, t } = useLocale();
  const { weekStartsOn, theme } = useTheme();
  const [range, setRange] = useState<Range | null>(null);
  const [analytics, setAnalytics] = useState<ExpenseAnalytics | null>(null);
  const [selected, setSelected] = useState<DayTotal>();
  const [failure, setFailure] = useState<Error | null>(null);

  const guides = useChartGuides();
  const changeRange = useCallback((next: Range) => {
    setRange(next);
    setFailure(null);
    setAnalytics(null);
    setSelected(undefined);
  }, []);

  useFocusEffect(useCallback(() => {
    changeRange({ preset: 'week', ...expenseRange('week', calendar, weekStartsOn) });
    return () => setRange(null);
  }, [calendar, changeRange, weekStartsOn]));

  useEffect(() => {
    if (!range) return;
    let active = true;
    const fallback = expenseRange('week', calendar, weekStartsOn);
    getExpenseAnalytics(range.since, range.until, fallback.since, fallback.until)
      .then(result => {
        if (!active) return;
        setAnalytics(result);
        setSelected(initialExpenseDay(result.days));
      })
      .catch(error => {
        if (active) setFailure(error);
      });
    return () => { active = false; };
  }, [calendar, range, weekStartsOn]);

  const days = analytics?.days;
  const stats = useMemo(() => dailyStatistics(days ?? []), [days]);
  const choosePeriod = (preset: Range['preset']) => {
    if (!range || range.preset === preset) return;
    changeRange(preset === 'custom'
      ? { ...range, preset }
      : { preset, ...expenseRange(preset, calendar, weekStartsOn) });
  };

  const shortDate = (key: string) => range?.preset === 'custom'
    ? formatDate(localDay(key))
    : formatDate(localDay(key), { day: 'numeric', month: 'short' });
  return (
    <Page style={styles.page}>
      <View style={styles.header}>
        <AppText bold style={styles.title}>{t('expenses.title')}</AppText>
        {days?.length ? (
          <Pressable onPress={() => choosePeriod('custom')} accessibilityRole="button" disabled={range?.preset === 'custom'}
            style={styles.calendarButton}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path d="M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z"
                stroke={theme.green} strokeWidth={1.7} strokeLinecap="round" />
            </Svg>
            <AppText accent style={styles.rangeLabel}>
              {days.length === 1 ? shortDate(days[0].date)
                : `${shortDate(days[0].date)} – ${shortDate(days[days.length - 1].date)}`}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {range ? (
        <View style={styles.filters}>
          <Segments items={periods} selected={range.preset} onSelect={choosePeriod}
            label={period => t(`expenses.${period}`)} />
          {range.preset === 'custom' ? (
            <View style={styles.row}>
              {(['since', 'until'] as const).map(bound => (
                <DateFilterField key={bound} compact clearInside showYear weekStartsOn={weekStartsOn}
                  label={t(`common.${bound}`)} value={range[bound]}
                  onChange={value => changeRange({ ...range, [bound]: value })} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {failure ? <AppText>{errorMessage(failure, t)}</AppText> : !analytics ? (
        <AppText muted>{t('expenses.loading')}</AppText>
      ) : (
        <>
          <Summary total={analytics.total} count={analytics.days.length} stats={stats} onSelect={setSelected} />
          <DailyLineChart guides={guides} data={analytics.days} selectedDate={selected?.date ?? null}
            onSelect={setSelected} mean={stats.mean} median={stats.median}
            standardDeviation={stats.standardDeviation} />
          {selected ? <DayExpenses key={selected.date} day={selected} /> : null}
          <Breakdown analytics={analytics} />
        </>
      )}
    </Page>
  );
}

function Segments<T extends string>({ items, selected, label, onSelect }: {
  items: readonly T[];
  selected: T;
  label: (item: T) => string;
  onSelect: (item: T) => void;
}) {
  const { theme } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  // Allow room for the longest translated period, including its selected weight.
  const twoRows = items.length === 4 && (width - 38) / fontScale < 4 * 86;
  return (
    <View accessibilityRole="tablist" style={[styles.segments, twoRows && styles.wrap, {
      backgroundColor: theme.surface, borderRadius: theme.terminal ? 0 : 13,
    }]}>
      {items.map(item => (
        <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: item === selected }}
          onPress={() => onSelect(item)}
          style={[styles.segment, twoRows && styles.half, item === selected && {
            borderRadius: theme.terminal ? 0 : 10, backgroundColor: `${theme.green}20`,
          }]}>
          <AppText bold={item === selected} accent={item === selected}
            muted={item !== selected} style={styles.segmentText}>{label(item)}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

function Amount({ value, hero = false }: { value: number; hero?: boolean }) {
  const { theme } = useTheme();
  const { formatNumber, direction } = useLocale();
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={[
      styles.amount, hero && styles.hero, {
        fontFamily: theme.fontBold, color: hero ? theme.green : theme.white, direction,
      },
    ]}>
      {formatNumber(value, { maximumFractionDigits: 2 })}
    </Text>
  );
}

function Summary({ total, count, stats, onSelect }: {
  total: number;
  count: number;
  stats: ReturnType<typeof dailyStatistics>;
  onSelect: (day: DayTotal) => void;
}) {
  const { formatDate, formatNumber, t } = useLocale();
  const { theme } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const measures = [
    { label: t('expenses.average'), value: stats.mean },
    { label: t('expenses.median'), value: stats.median },
    { label: t('expenses.deviation'), value: stats.standardDeviation },
  ];
  const longest = Math.max(...measures.map(({ value }) => formatNumber(value, { maximumFractionDigits: 2 }).length));
  const stacked = (width - 72) / fontScale < Math.max(240, longest * 20);
  return (
    <View style={styles.summary}>
      <View>
        <AppText muted>{t('expenses.total')}  ·  {t(count === 1 ? 'expenses.oneDay' : 'expenses.days', { count })}</AppText>
        <Amount hero value={total} />
      </View>
      <View style={[styles.panel, !theme.terminal && styles.round, { backgroundColor: theme.surface }]}>
        <View style={stacked ? styles.stack : styles.row}>
          {measures.map(({ label, value }) => (
            <View key={label} style={stacked ? styles.header : styles.column}>
              <AppText muted style={styles.caption}>{label}</AppText>
              <Amount value={value} />
            </View>
          ))}
        </View>
        <View style={[styles.row, styles.divider, { borderColor: theme.border }]}>
          {[stats.highest, stats.lowest].map((day, index) => day && (
            <Pressable key={index} accessibilityRole="button" onPress={() => onSelect(day)}
              style={({ pressed }) => [styles.column, pressed && styles.pressed]}>
              <View style={styles.extreme}>
                <AppText muted style={styles.caption}>{t(index ? 'expenses.minDay' : 'expenses.maxDay')}</AppText>
                <Svg width={14} height={14} viewBox="0 0 16 16" fill="none">
                  <Path d={index ? 'M3 3l10 10M5 13h8V5' : 'M3 13L13 3M5 3h8v8'}
                    stroke={theme.green} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
              <Amount value={day.total} />
              <AppText accent style={styles.caption}>
                {formatDate(localDay(day.date), { day: 'numeric', month: 'short' })}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

function DayExpenses({ day }: { day: DayTotal }) {
  const { t, formatDate } = useLocale();
  const { theme } = useTheme();
  const [items, setItems] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      let offset = 0;
      while (active) {
        const page = await getExpensesOnDate(day.date, EXPENSES_BATCH_SIZE, offset);
        if (!active || !page.items.length) return;
        setItems(current => [...current, ...page.items]);
        offset += page.items.length;
        if (offset >= page.total) return;
      }
    }
    load().catch(error => {
      if (active) setFailure(error);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [day.date]);

  return (
    <View style={[styles.panel, !theme.terminal && styles.round, { backgroundColor: theme.surface }]}>
      <View style={styles.header}>
        <AppText bold accent>{formatDate(localDay(day.date), {
          weekday: 'long', month: 'short', day: 'numeric', year: 'numeric',
        })}</AppText>
        <Amount value={day.total} />
      </View>
      {items.map(expense => {
        const entities = [
          ...expense.tags.map(tag => `#${tag}`),
          ...expense.people.map(person => `@${person}`),
          ...expense.places.map(place => `&${place}`),
        ];
        return (
          <View key={expense.id} style={[styles.row, styles.divider, { borderColor: theme.border }]}>
            <View style={styles.column}>
              <AppText>{entities.join(' ') || '—'}</AppText>
              <AppText muted style={styles.caption}>
                {formatDate(new Date(expense.occurredAt), { hour: '2-digit', minute: '2-digit' })}
              </AppText>
            </View>
            <Amount value={expense.amount ?? 0} />
          </View>
        );
      })}
      {failure ? <AppText>{errorMessage(failure, t)}</AppText> : loading ? (
        <AppText muted>{t(items.length ? 'common.loadingMore' : 'expenses.loading')}</AppText>
      ) : !items.length ? <AppText muted>{t('expenses.noneOnDay')}</AppText> : null}
    </View>
  );
}

function Breakdown({ analytics }: { analytics: ExpenseAnalytics }) {
  const { t } = useLocale();
  const { theme } = useTheme();
  const [dimension, setDimension] = useState<'tags' | 'people'>('tags');
  const [expanded, setExpanded] = useState(false);
  const rows = dimension === 'tags' ? analytics.topTags : analytics.topPeople;
  const max = rows[0]?.total;
  return (
    <View style={styles.breakdown}>
      <AppText bold style={styles.section}>{t('expenses.breakdown')}</AppText>
      <Segments items={['tags', 'people'] as const} selected={dimension}
        label={item => t(`tabs.${item}`)}
        onSelect={item => { setDimension(item); setExpanded(false); }} />
      {!rows.length ? (
        <AppText muted>{t(dimension === 'tags' ? 'expenses.noTagged' : 'expenses.noPeople')}</AppText>
      ) : null}
      {rows.slice(0, expanded ? 20 : 5).map(item => (
        <View key={item.label} style={styles.stack}>
          <View style={styles.row}>
            <AppText style={styles.column}>{item.label}</AppText>
            <Amount value={item.total} />
          </View>
          <View style={[styles.track, { backgroundColor: theme.surfaceRaised, borderRadius: theme.terminal ? 0 : 4 }]}>
            <View style={{ backgroundColor: theme.green, height: '100%', borderRadius: theme.terminal ? 0 : 4,
              width: `${max ? 100 * item.total / max : 0}%` }} />
          </View>
        </View>
      ))}
      {rows.length > 5 ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          onPress={() => setExpanded(current => !current)} style={styles.showAll}>
          <AppText accent bold>{expanded ? t('expenses.showLess') : t('expenses.showAll', { count: rows.length })}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
  section: { fontSize: 17, lineHeight: 24 },
  calendarButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, maxWidth: '100%' },
  rangeLabel: { fontSize: 12, flexShrink: 1 },
  filters: { gap: 10, marginTop: -8 },
  segments: { flexDirection: 'row', padding: 3 },
  wrap: { flexWrap: 'wrap' },
  half: { flexBasis: '50%' },
  segment: { flexGrow: 1, flexShrink: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, paddingHorizontal: 4 },
  segmentText: { textAlign: 'center', fontSize: 12, lineHeight: 17 },
  summary: { gap: 12 },
  amount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 1 },
  hero: { fontSize: 36, letterSpacing: -1 },
  panel: { padding: 14, gap: 12 },
  round: { borderRadius: 16 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  column: { flex: 1, gap: 3 },
  stack: { gap: 7 },
  caption: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 11 },
  extreme: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  pressed: { opacity: 0.6 },
  breakdown: { gap: 16, paddingTop: 6, paddingBottom: 16 },
  track: { height: 6, overflow: 'hidden' },
  showAll: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
