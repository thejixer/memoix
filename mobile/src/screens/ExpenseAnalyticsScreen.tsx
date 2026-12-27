import { errorMessage, useLocale } from '../locale';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  ExpenseAnalytics,
  getExpenseAnalytics,
  getExpensesOnDate,
} from '../database';
import { localDateKey, Memory } from '../domain';
import { AppText, Card, DateFilterField, KPICard, Page } from '../components/ui';
import { CompositeBarChart, DailyLineChart } from '../components/ExpenseCharts';
import { useTheme } from '../theme';

const EXPENSES_BATCH_SIZE = 40;

function focusDateInRange(days: ExpenseAnalytics['days'], selected: string | null) {
  return selected && days.some(day => day.date === selected)
    ? selected
    : days[days.length - 1]?.date ?? null;
}

function getDefaultDateRange(weekStartsOn: number, now = new Date()) {
  const since = new Date(now);
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - ((since.getDay() - weekStartsOn + 7) % 7));
  const until = new Date(since);
  until.setDate(until.getDate() + 6);
  return { since: localDateKey(since), until: localDateKey(until) };
}

const emptyAnalytics: ExpenseAnalytics = {
  days: [],
  total: 0,
  topTags: [],
  topPeople: [],
};

export default function ExpenseAnalyticsScreen() {
  const { formatDate, formatNumber, t } = useLocale();
  const { weekStartsOn } = useTheme();
  const [filters, setFilters] = useState<ReturnType<typeof getDefaultDateRange> | null>(null);
  const { since, until } = filters ?? getDefaultDateRange(weekStartsOn);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState(emptyAnalytics);
  const [selectedDay, setSelectedDay] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const currentFocusDate = focusDateInRange(analytics.days, selectedDate);
  const focusDay = currentFocusDate ? new Date(`${currentFocusDate}T12:00:00`) : null;
  const focusDayTotal =
    analytics.days.find(day => day.date === currentFocusDate)?.total ?? 0;

  useFocusEffect(
    useCallback(() => {
      setFilters(getDefaultDateRange(weekStartsOn));
      setSelectedDate(null);
    }, [weekStartsOn]),
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setLoadingMore(false);
      setFailure(null);
      setSelectedDay([]);
      const fallback = getDefaultDateRange(weekStartsOn);
      getExpenseAnalytics(since, until, fallback.since, fallback.until)
        .then(async nextAnalytics => {
          if (!active) return;
          setAnalytics(nextAnalytics);
          const date = focusDateInRange(nextAnalytics.days, selectedDate);
          if (!date) {
            setSelectedDay([]);
            return;
          }
          let offset = 0;
          let total = 0;
          do {
            const page = await getExpensesOnDate(date, EXPENSES_BATCH_SIZE, offset);
            if (!active) return;
            total = page.total;
            if (!page.items.length) break;
            setSelectedDay(current =>
              offset === 0 ? page.items : [...current, ...page.items],
            );
            offset += page.items.length;
            setLoadingMore(offset < total);
          } while (offset < total);
        })
        .catch(error => {
          if (active) {
            setFailure(error instanceof Error ? error : new Error(String(error)));
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            setLoadingMore(false);
          }
        });
      return () => {
        active = false;
      };
    }, [selectedDate, since, until, weekStartsOn]),
  );

  const focusDate = currentFocusDate;
  const dailyAmounts = analytics.days.map(day => day.total);
  const sortedDailyAmounts = [...dailyAmounts].sort((a, b) => a - b);
  const dailyMean = dailyAmounts.length
    ? dailyAmounts.reduce((sum, amount) => sum + amount, 0) / dailyAmounts.length
    : 0;
  const middle = Math.floor(sortedDailyAmounts.length / 2);
  const dailyMedian = !sortedDailyAmounts.length
    ? 0
    : sortedDailyAmounts.length % 2
      ? sortedDailyAmounts[middle]
      : (sortedDailyAmounts[middle - 1] + sortedDailyAmounts[middle]) / 2;
  const dailyStdDev = dailyAmounts.length
    ? Math.sqrt(
        dailyAmounts.reduce(
          (sum, amount) => sum + (amount - dailyMean) ** 2,
          0,
        ) / dailyAmounts.length,
      )
    : 0;
  const maxDay = analytics.days.reduce<(typeof analytics.days)[number] | null>(
    (best, day) => (best == null || day.total > best.total ? day : best),
    null,
  );
  const minDay = analytics.days.reduce<(typeof analytics.days)[number] | null>(
    (best, day) => (best == null || day.total < best.total ? day : best),
    null,
  );

  return (
    <Page>
      <AppText bold accent style={styles.title}>{t('expenses.title')}</AppText>
      <View style={styles.dates}>
        <View style={styles.dateSlot}>
          <DateFilterField
            weekStartsOn={weekStartsOn}
            label={t('common.since')}
            value={since}
            compact
            clearInside
            onChange={value => {
              setFilters({ since: value, until });
              setSelectedDate(null);
            }}
          />
        </View>
        <View style={styles.dateSlot}>
          <DateFilterField
            weekStartsOn={weekStartsOn}
            label={t('common.until')}
            value={until}
            compact
            clearInside
            onChange={value => {
              setFilters({ since, until: value });
              setSelectedDate(null);
            }}
          />
        </View>
      </View>
      {failure ? <Card><AppText>{errorMessage(failure, t)}</AppText></Card> : null}
      <View style={styles.statsGrid}>
        {[
          { label: t('common.total'), value: analytics.total },
          { label: t('expenses.mean'), value: dailyMean },
          { label: t('expenses.median'), value: dailyMedian },
          { label: t('common.standardDeviation'), value: dailyStdDev },
          { label: t('expenses.maxDay'), value: maxDay?.total ?? 0 },
          { label: t('expenses.minDay'), value: minDay?.total ?? 0 },
        ].map(({ label, value }) => (
          <KPICard
            key={label}
            label={label}
            value={formatNumber(value, { maximumFractionDigits: 2 })}
          />
        ))}
      </View>
      <DailyLineChart
        data={analytics.days}
        selectedDate={focusDate}
        onSelect={setSelectedDate}
        mean={dailyMean}
        median={dailyMedian}
        standardDeviation={dailyStdDev}
      />
      <Card>
        <AppText bold accent>
          {focusDay
            ? t('expenses.selectedDay', { date: formatDate(focusDay, {
                weekday: 'long', month: 'short', day: 'numeric', year: 'numeric',
              }) })
            : t('expenses.selectDay')}
        </AppText>
        {focusDay ? (
          <View style={styles.dayTotal}>
            <AppText muted style={styles.dayTotalLabel}>{t('expenses.dayTotal')}</AppText>
            <AppText bold accent>
              {formatNumber(focusDayTotal, { maximumFractionDigits: 2 })}
            </AppText>
          </View>
        ) : null}
        {loading && !selectedDay.length ? (
          <AppText muted>{t('expenses.loading')}</AppText>
        ) : selectedDay.length ? (
          selectedDay.map(expense => {
            const entities = [
              ...expense.tags.map(tag => `#${tag}`),
              ...expense.people.map(person => `@${person}`),
              ...expense.places.map(place => `&${place}`),
            ];
            return (
              <View key={expense.id} style={styles.expenseRow}>
                <AppText>{entities.join(' ') || '—'}</AppText>
              </View>
            );
          })
        ) : (
          <AppText muted>{t('expenses.noneOnDay')}</AppText>
        )}
        {loadingMore ? <AppText muted>{t('common.loadingMore')}</AppText> : null}
      </Card>
      <CompositeBarChart title={t('expenses.topTags')} data={analytics.topTags} />
      <CompositeBarChart title={t('expenses.topPeople')} data={analytics.topPeople} />
    </Page>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, letterSpacing: 1 },
  dates: { flexDirection: 'row', width: '100%', gap: 8 },
  dateSlot: { width: '48%' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 10 },
  dayTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  dayTotalLabel: { fontSize: 11 },
  expenseRow: {
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#18351B',
  },
});
