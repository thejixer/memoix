import { ComponentRef, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { calendarParts } from '../calendar';
import { localDateKey } from '../domain';
import { useLocale, weekdayDate } from '../locale';
import { useTheme } from '../theme';
import { AppText } from './ui';

export default function ActivityHeatmap({
  counts,
  range,
  weekStartsOn = 0,
}: {
  counts: Record<string, number>;
  range: { start: Date; end: Date };
  weekStartsOn?: number;
}) {
  const { theme } = useTheme();
  const { calendar, direction, formatDate, t } = useLocale();
  const chartRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const weeks = useMemo(() => {
    const { start, end } = range;
    const cursor = new Date(start);
    cursor.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7));
    const result: (Date | null)[][] = [];
    while (cursor <= end) {
      const week: (Date | null)[] = [];
      for (let day = 0; day < 7; day += 1) {
        week.push(cursor >= start && cursor <= end ? new Date(cursor) : null);
        cursor.setDate(cursor.getDate() + 1);
      }
      result.push(week);
    }
    return result;
  }, [weekStartsOn, range]);

  const max = Math.max(1, ...Object.values(counts));
  const monthLabels = weeks.map(week => {
    const start = week.find(date => date && calendarParts(calendar, date).day === 1);
    return start ? formatDate(start, { month: 'short' }) : '';
  });
  const dayLabels = Array.from({ length: 7 }, (_, index) =>
    formatDate(weekdayDate((weekStartsOn + index) % 7), { weekday: 'narrow' }),
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.labels}>
        {dayLabels.map((day, index) => (
          <AppText key={`${day}-${index}`} muted style={styles.dayLabel}>{day}</AppText>
        ))}
      </View>
      <ScrollView
        ref={chartRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chart}
        onContentSizeChange={() => chartRef.current?.scrollToEnd({ animated: false })}
      >
        <View style={{ width: weeks.length * 7, direction }}>
          <View style={[styles.months, { width: weeks.length * 7 }]}>
            {monthLabels.map((month, index) =>
              month ? (
                <AppText
                  key={`month-${index}`}
                  muted
                  numberOfLines={1}
                  style={[styles.monthLabel, { start: index * 7 }]}
                >
                  {month}
                </AppText>
              ) : null,
            )}
          </View>
          <View style={styles.weeks}>
            {weeks.map((week, index) => (
              <View key={index} style={styles.week}>
                {week.map((date, dayIndex) => {
                  if (!date) return <View key={dayIndex} style={styles.emptyCell} />;
                  const key = localDateKey(date);
                  const count = counts[key] ?? 0;
                  const opacity = count === 0 ? 0.16 : 0.35 + (count / max) * 0.65;
                  return (
                    <View
                      key={dayIndex}
                      accessible
                      accessibilityLabel={t(count === 1 ? 'timeline.heatmapOne' : 'timeline.heatmapCount', { count, date: formatDate(date) })}
                      style={[styles.cell, theme.terminal && styles.terminalCell, { opacity, backgroundColor: theme.green }]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  terminalCell: { borderRadius: 0 },
  wrapper: { flexDirection: 'row', gap: 5 },
  chart: { flex: 1, direction: 'ltr' },
  labels: { justifyContent: 'space-between', paddingVertical: 1 },
  dayLabel: { height: 7, fontSize: 7, lineHeight: 7 },
  weeks: { flexDirection: 'row', gap: 1 },
  months: { position: 'relative', height: 12, marginBottom: 3 },
  monthLabel: { position: 'absolute', width: 28, fontSize: 7, lineHeight: 10 },
  week: { gap: 1 },
  cell: { width: 6, height: 6, borderRadius: 2 },
  emptyCell: { width: 6, height: 6 },
});
