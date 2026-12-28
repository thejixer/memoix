import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { calendarParts, lastYear, yearRange } from '../calendar';
import { localDateKey } from '../domain';
import { useLocale, weekdayDate } from '../locale';
import { animateExpansion } from '../motion';
import { useTheme } from '../theme';
import { activityWeeks, Bounds, inBounds, initialActivityDay, stepDay } from '../timeline';
import { ChartExpandIcon, ChartRotateIcon, useChartFullscreen } from './ChartFullscreen';
import { AppText } from './ui';

export type ActivityPosition = { day: string; offset: number };
type Props = {
  loading: boolean;
  counts: Record<string, number>;
  year: number;
  bounds: Bounds;
  onYear: (year: number) => void;
  onView: (position: ActivityPosition) => void;
  restore?: ActivityPosition;
  reducedMotion: boolean;
};

function Arrow({ next, label, onPress, disabled }: {
  next: boolean; label: string; onPress: () => void; disabled: boolean;
}) {
  const { direction } = useLocale();
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [styles.icon, { opacity: disabled ? 0.25 : pressed ? 0.55 : 1 }]}>
      <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
        <Path d={next === (direction === 'ltr') ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}
          stroke={theme.green} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

export default function ActivityHeatmap({ loading, counts, year, bounds, onYear, onView, restore, reducedMotion }: Props) {
  const { theme, weekStartsOn } = useTheme();
  const { direction, calendar, t, formatNumber, formatDate } = useLocale();
  const full = useChartFullscreen();
  const weeks = useMemo(() => activityWeeks(calendar, year, weekStartsOn), [calendar, year, weekStartsOn]);
  const { start, end } = yearRange(calendar, year);
  const range = {
    since: bounds.since > localDateKey(start) ? bounds.since : localDateKey(start),
    until: bounds.until && bounds.until < localDateKey(end) ? bounds.until : localDateKey(end),
  };
  const initial = initialActivityDay(counts, range);
  const [picked, setPicked] = useState(restore?.day);
  const day = initial && picked && inBounds(picked, range) ? picked : initial;
  const selectDay = useCallback((key: string) => {
    animateExpansion(reducedMotion);
    setPicked(key);
  }, [reducedMotion]);
  function changeYear(value: number) {
    setPicked(undefined);
    onYear(value);
  }
  const previous = day && stepDay(day, -1, range);
  const next = day && stepDay(day, 1, range);
  const offset = useRef(restore?.offset ?? 0);
  const yearLabel = (value: number) => formatNumber(value, { useGrouping: false });
  const panel = [styles.panel, { backgroundColor: theme.surface },
    theme.terminal && { borderWidth: 1, borderColor: theme.border, borderRadius: 0 }];

  const header = (expanded: boolean) => (
    <View style={styles.heading}>
      <AppText bold style={styles.title}>{t('timeline.activity')}</AppText>
      <View style={styles.controls}>
        <Arrow next={false} label={t('timeline.showYear', { year: yearLabel(year - 1) })}
          disabled={year <= 1} onPress={() => changeYear(year - 1)} />
        <AppText bold accent>{yearLabel(year)}</AppText>
        <Arrow next label={t('timeline.showYear', { year: yearLabel(year + 1) })}
          disabled={year >= lastYear[calendar]} onPress={() => changeYear(year + 1)} />
        {expanded && <Pressable accessibilityRole="button" style={styles.icon}
          accessibilityLabel={t(full.landscape ? 'expenses.usePortrait' : 'expenses.useLandscape')}
          onPress={full.rotateFullscreen}>
          <ChartRotateIcon color={theme.green} />
        </Pressable>}
        <Pressable accessibilityRole="button" style={styles.icon}
          accessibilityLabel={t(expanded ? 'expenses.closeChart' : 'expenses.expandChart')}
          onPress={() => expanded ? void full.closeFullscreen() : full.setFullscreen(true)}>
          <ChartExpandIcon color={theme.green} collapse={expanded} />
        </Pressable>
      </View>
    </View>
  );

  function chart(expanded: boolean) {
    if (!day) return (
      <View style={[panel, loading && styles.loading]}>
        <AppText muted>{t(loading ? 'timeline.updatingAnalytics' : 'timeline.emptyYear')}</AppText>
      </View>
    );
    const selected = day;
    const count = counts[day] ?? 0;
    return (
      <View style={panel}>
        <Grid weeks={weeks} counts={counts} range={range} selected={day}
          expanded={expanded} reducedMotion={reducedMotion} onSelect={selectDay}
          restore={expanded ? undefined : restore}
          onScroll={x => { if (!expanded) offset.current = x; }} />
        <View style={styles.legend}>
          <AppText muted style={styles.small}>{t('timeline.less')}</AppText>
          {[0.13, 0.35, 0.55, 0.78, 1].map(opacity => (
            <View key={opacity} style={{ opacity, backgroundColor: theme.green, width: 10, height: 10,
              borderRadius: theme.terminal ? 0 : 2 }} />
          ))}
          <AppText muted style={styles.small}>{t('timeline.more')}</AppText>
        </View>
        <View style={[styles.selection, { borderTopColor: theme.border }]}>
          <Arrow next={false} disabled={!previous} label={t('expenses.previousDay')}
            onPress={() => previous && selectDay(previous)} />
          <View style={styles.day} accessibilityLiveRegion="polite">
            <AppText bold style={styles.center}>{formatDate(new Date(day + 'T12:00:00'),
              { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</AppText>
            <AppText muted style={styles.center}>{t(count === 1 ? 'timeline.single' : 'timeline.count', { count })}</AppText>
          </View>
          <Arrow next disabled={!next} label={t('expenses.nextDay')} onPress={() => next && selectDay(next)} />
        </View>
        {count > 0 && (
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.view, {
            backgroundColor: theme.green + '17', opacity: pressed ? 0.65 : 1, borderRadius: theme.terminal ? 0 : 12,
          }]} onPress={async () => {
            if (expanded) await full.closeFullscreen();
            onView({ day: selected, offset: offset.current });
          }}>
            <AppText accent bold>{t('timeline.view')}</AppText>
          </Pressable>
        )}
      </View>
    );
  }
  return (
    <View style={styles.section}>
      {header(false)}
      {chart(false)}
      <Modal visible={full.fullscreen} animationType={reducedMotion ? 'none' : 'fade'} presentationStyle="fullScreen"
        supportedOrientations={['portrait', 'landscape']} onRequestClose={full.closeFullscreen}>
        <SafeAreaView style={{ flex: 1, direction, backgroundColor: theme.background }}>
          <ScrollView contentContainerStyle={styles.full}>
            {header(true)}
            {full.fullscreen && chart(true)}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function Grid({ weeks, counts, range, selected, expanded, reducedMotion, onSelect, onScroll, restore }: {
  weeks: (string | null)[][];
  counts: Record<string, number>;
  range: Bounds;
  selected: string;
  expanded: boolean;
  reducedMotion: boolean;
  onSelect: (date: string) => void;
  onScroll: (x: number) => void;
  restore?: ActivityPosition;
}) {
  const { theme, weekStartsOn } = useTheme();
  const { calendar, direction, formatDate } = useLocale();
  const { fontScale } = useWindowDimensions();
  const [viewport, setViewport] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const position = useRef<number | null>(null);
  const pitch = Math.max(expanded ? 19 : 15, Math.ceil(15 * fontScale));
  const monthHeight = Math.ceil(22 * fontScale);
  const width = weeks.length * pitch;
  const max = Math.max(1, ...Object.values(counts));
  const months = useMemo(() => weeks.map(week => {
    const first = week.find(key => key && calendarParts(calendar, new Date(key + 'T12:00:00')).day === 1);
    return first && formatDate(new Date(first + 'T12:00:00'), { month: 'short' });
  }), [weeks, calendar, formatDate]);
  const index = weeks.findIndex(week => week.includes(selected));
  const x = (direction === 'rtl' ? weeks.length - 1 - index : index) * pitch;
  useEffect(() => {
    if (!viewport || index < 0) return;
    const previous = position.current;
    const saved = previous === null && restore?.day === selected &&
      x >= restore.offset && x + pitch <= restore.offset + viewport ? restore.offset : undefined;
    const visible = previous !== null && x >= previous && x + pitch <= previous + viewport;
    if (visible) return;
    const target = Math.max(0, Math.min(width - viewport, saved ?? x - viewport / 2));
    position.current = target;
    scroll.current?.scrollTo({ x: target, animated: previous !== null && !reducedMotion });
  }, [index, x, selected, pitch, viewport, width, reducedMotion, restore]);

  // Both columns reserve the identical month heading and seven row slots.
  return (
    <View style={styles.grid}>
      <View style={{ paddingTop: monthHeight }}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={{ height: pitch, justifyContent: 'center' }}>
            <AppText muted style={styles.small}>
              {formatDate(weekdayDate((weekStartsOn + i) % 7), { weekday: 'short' })}
            </AppText>
          </View>
        ))}
      </View>
      <ScrollView horizontal ref={scroll} style={styles.scroller} showsHorizontalScrollIndicator={false}
        onLayout={event => setViewport(event.nativeEvent.layout.width)}
        scrollEventThrottle={32} onScroll={event => {
          position.current = event.nativeEvent.contentOffset.x;
          onScroll(position.current);
        }}>
        <View style={{ width, direction }}>
          <View style={{ height: monthHeight }}>
            {months.map((label, i) => label && (
              <AppText key={i} muted numberOfLines={1} style={[styles.month, {
                start: i * pitch, width: Math.min(4, weeks.length - i) * pitch,
              }]}>{label}</AppText>
            ))}
          </View>
          <View style={styles.weeks}>
            {weeks.map((week, i) => (
              <Week key={i} week={week} pitch={pitch} counts={counts} max={max} since={range.since}
                until={range.until} selected={i === index ? selected : undefined} onSelect={onSelect} />
            ))}
            {index >= 0 && <View pointerEvents="none" style={{
              position: 'absolute', start: index * pitch, top: weeks[index].indexOf(selected) * pitch,
              width: pitch, height: pitch, borderRadius: theme.terminal ? 0 : 4, borderWidth: 1.5, borderColor: theme.white,
            }} />}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// Stepping between days only needs to update the old and new selected weeks.
const Week = memo(function Week({ week, pitch, counts, max, since, until, selected, onSelect }: Bounds & {
  week: (string | null)[];
  pitch: number;
  counts: Record<string, number>;
  max: number;
  selected?: string;
  onSelect: (date: string) => void;
}) {
  const { theme } = useTheme();
  const { formatDate, t } = useLocale();
  return (
    <View style={{ width: pitch }}>
      {week.map((key, row) => {
        if (!key) return <View key={row} style={{ height: pitch }} />;
        const count = counts[key] ?? 0;
        const enabled = inBounds(key, { since, until });
        return (
          <Pressable key={key} accessibilityRole="button" disabled={!enabled}
            accessibilityState={{ selected: selected === key, disabled: !enabled }}
            accessibilityLabel={t(count === 1 ? 'timeline.heatmapOne' : 'timeline.heatmapCount', {
              count, date: formatDate(new Date(key + 'T12:00:00')),
            })}
            onPress={() => onSelect(key)} style={{ width: pitch, height: pitch, padding: 1.5 }}>
            <View style={{ flex: 1, backgroundColor: theme.green, borderRadius: theme.terminal ? 0 : 3,
              opacity: !enabled ? 0.045 : count === 0 ? 0.13 : 0.35 + (count / max) * 0.65 }} />
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  section: { gap: 7 },
  full: { flexGrow: 1, justifyContent: 'center', gap: 10, padding: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  title: { fontSize: 17, lineHeight: 24 },
  controls: { flexDirection: 'row', alignItems: 'center', marginStart: 'auto' },
  icon: { width: 40, height: 44, justifyContent: 'center', alignItems: 'center' },
  panel: { borderRadius: 16, padding: 14, gap: 12 },
  loading: { minHeight: 250, justifyContent: 'center', alignItems: 'center' },
  grid: { flexDirection: 'row', gap: 7 },
  scroller: { flex: 1, direction: 'ltr' },
  weeks: { flexDirection: 'row' },
  month: { position: 'absolute', fontSize: 11, lineHeight: 16 },
  small: { fontSize: 10, lineHeight: 13 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  selection: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  day: { flex: 1, alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  view: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
