import { useLocale } from '../locale';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { DayTotal } from '../domain';
import { useTheme } from '../theme';
import { AppText } from './ui';
import { chartDayIndex } from '../expenseAnalytics';

type ChartStatistic = 'mean' | 'median' | 'deviation';
type ChartVisibility = Record<ChartStatistic, boolean>;

const statisticDashes: Record<ChartStatistic, string> = {
  mean: '7 4',
  median: '8 3 2 3',
  deviation: '2 4',
};

export function useChartGuides() {
  const [visible, setVisible] = useState<ChartVisibility>({
    mean: true, median: true, deviation: false,
  });
  return {
    visible,
    toggle: (key: ChartStatistic) => setVisible(current => ({ ...current, [key]: !current[key] })),
  };
}

export function DailyLineChart({
  guides: { visible, toggle },
  data,
  selectedDate,
  onSelect,
  mean,
  median,
  standardDeviation,
}: {
  guides: ReturnType<typeof useChartGuides>;
  data: DayTotal[];
  selectedDate: string | null;
  onSelect: (day: DayTotal) => void;
  mean: number;
  median: number;
  standardDeviation: number;
}) {
  const { direction, t } = useLocale();
  const { theme } = useTheme();
  const [fullscreen, setFullscreen] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const orientationChanged = useRef(false);
  const orientationBusy = useRef(false);
  const closeRequested = useRef(false);

  useEffect(() => () => {
    if (orientationChanged.current) {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, []);

  const closeFullscreen = async () => {
    if (orientationBusy.current) {
      closeRequested.current = true;
      return;
    }
    closeRequested.current = false;
    orientationBusy.current = true;
    try {
      if (orientationChanged.current) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        orientationChanged.current = false;
      }
    } catch {
      // The platform may refuse an orientation lock on resizable windows.
    } finally {
      orientationBusy.current = false;
      setLandscape(false);
      setFullscreen(false);
    }
  };

  const rotateFullscreen = async () => {
    if (orientationBusy.current) return;
    orientationBusy.current = true;
    try {
      const next = !landscape;
      if (next) orientationChanged.current = true;
      await ScreenOrientation.lockAsync(next
        ? ScreenOrientation.OrientationLock.LANDSCAPE
        : ScreenOrientation.OrientationLock.PORTRAIT_UP);
      orientationChanged.current = next;
      setLandscape(next);
    } catch {
      // Keep the chart usable if the device does not support orientation locks.
    } finally {
      orientationBusy.current = false;
      if (closeRequested.current) void closeFullscreen();
    }
  };

  const statistics = [
    { key: 'mean' as const, label: t('expenses.mean'), color: theme.greenSoft },
    { key: 'median' as const, label: t('expenses.median'), color: theme.muted },
    { key: 'deviation' as const, label: t('expenses.sdBand'), color: theme.green },
  ];
  const controls = (
    <View style={styles.chartControls}>
      {statistics.map(stat => (
        <Pressable
          key={stat.key}
          accessibilityRole="button"
          accessibilityState={{ selected: visible[stat.key] }}
          onPress={() => toggle(stat.key)}
          style={[styles.statButton, {
            borderRadius: theme.terminal ? 0 : 10,
            backgroundColor: visible[stat.key] ? theme.surfaceRaised : theme.background,
          }]}
        >
          <Svg width={16} height={10} opacity={visible[stat.key] ? 1 : 0.4}>
            <Line x1={1} x2={15} y1={5} y2={5} stroke={stat.color}
              strokeWidth={2} strokeDasharray={statisticDashes[stat.key]} />
          </Svg>
          <AppText style={styles.statLabel} muted={!visible[stat.key]}>{stat.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
  const plotProps = { data, selectedDate, onSelect, mean, median, standardDeviation, visible };
  const header = (expanded: boolean) => (
    <View style={styles.chartHeader}>
      <AppText bold style={styles.chartTitle}>{t('expenses.daily')}</AppText>
      <View style={styles.headerActions}>
        {expanded ? (
          <Pressable accessibilityRole="button"
            accessibilityLabel={t(landscape ? 'expenses.usePortrait' : 'expenses.useLandscape')}
            onPress={() => void rotateFullscreen()} style={styles.iconButton}>
            <ChartRotateIcon color={theme.green} />
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button"
          accessibilityLabel={t(expanded ? 'expenses.closeChart' : 'expenses.expandChart')}
          onPress={() => expanded ? void closeFullscreen() : setFullscreen(true)} style={styles.iconButton}>
          <ChartExpandIcon color={theme.green} collapse={expanded} />
        </Pressable>
      </View>
    </View>
  );
  return (
    <View style={styles.chart}>
      {header(false)}
      <DailyChartPlot {...plotProps} />
      {controls}
      <Modal visible={fullscreen} animationType="fade" presentationStyle="fullScreen"
        supportedOrientations={['portrait', 'landscape']} onRequestClose={() => void closeFullscreen()}>
        <SafeAreaView style={[styles.fullscreen, { direction, backgroundColor: theme.background }]}>
          {header(true)}
          <DailyChartPlot {...plotProps} expanded />
          {controls}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function ChartExpandIcon({ color, collapse = false }: { color: string; collapse?: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d={collapse
        ? 'M14 4v6h6 M10 20v-6H4 M14 10l7-7 M10 14l-7 7'
        : 'M14 4h6v6 M10 20H4v-6 M20 4l-7 7 M4 20l7-7'}
        stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChartRotateIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M7 3h7v10H7z M12 17h9v5h-9z M17 5a7 7 0 0 1 4 8 M18 10l3 3 2-3"
        stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function DailyChartPlot({
  data, selectedDate, onSelect, mean, median, standardDeviation, visible, expanded = false,
}: {
  data: DayTotal[];
  selectedDate: string | null;
  onSelect: (day: DayTotal) => void;
  mean: number;
  median: number;
  standardDeviation: number;
  visible: ChartVisibility;
  expanded?: boolean;
}) {
  const { formatDate, formatNumber, t } = useLocale();
  const { theme } = useTheme();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [preview, setPreview] = useState<number | null>(null);
  const width = size.width || Math.max(1, window.width - 32);
  const height = expanded ? size.height || 190 : 190;
  const top = 14;
  const bottom = height - 30;
  const upper = mean + standardDeviation;
  const lower = mean - standardDeviation;
  const maximum = useMemo(() => data.reduce((max, day) => Math.max(max, day.total),
    Math.max(1, visible.deviation ? upper : 0)), [data, upper, visible.deviation]);
  const ticks = [0, maximum / 2, maximum].map(value => ({
    value, label: formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 }),
  }));
  const left = Math.min(width / 3, Math.max(32, ...ticks.map(tick => tick.label.length * 6 + 10)));
  const right = Math.max(left, width - 18);
  const plotWidth = right - left;
  const { xFor, yFor, points } = useMemo(() => {
    const xFor = (index: number) => left + (data.length === 1 ? 0.5 : index / (data.length - 1)) * plotWidth;
    const yFor = (value: number) => bottom - value / maximum * (bottom - top);
    const points = data.map((day, i) => `${xFor(i).toFixed(2)},${yFor(day.total).toFixed(2)}`).join(' ');
    return { xFor, yFor, points };
  }, [data, left, plotWidth, bottom, maximum]);
  const labelCount = Math.min(data.length, Math.max(2, Math.floor(plotWidth / 48) + 1));
  const indices = Array.from({ length: labelCount }, (_, index) =>
    Math.round(index * (data.length - 1) / Math.max(1, labelCount - 1)));
  const committedIndex = useMemo(() => data.findIndex(day => day.date === selectedDate), [data, selectedDate]);
  const index = preview ?? committedIndex;
  const selected = data[index];
  const gradient = expanded ? 'dailyExpanded' : 'daily';
  const describeDay = (day: DayTotal) => t('common.labelValue', {
    label: formatDate(new Date(`${day.date}T12:00:00`)),
    value: formatNumber(day.total, { maximumFractionDigits: 2 }),
  });
  const responder = useMemo(() => {
    const indexAt = (x: number) => chartDayIndex(x - left, plotWidth, data.length);
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.3,
      onPanResponderGrant: event => setPreview(indexAt(event.nativeEvent.locationX)),
      onPanResponderMove: event => setPreview(indexAt(event.nativeEvent.locationX)),
      onPanResponderRelease: event => {
        setPreview(null);
        onSelect(data[indexAt(event.nativeEvent.locationX)]);
      },
      onPanResponderTerminate: () => setPreview(null),
    });
  }, [data, left, onSelect, plotWidth]);

  // Step through dense ranges even when several dates share a pixel.
  const dayButton = (step: -1 | 1) => {
    if (data.length < 2) return null;
    const day = data[index + step];
    return (
      <Pressable style={styles.iconButton} accessibilityRole="button"
        accessibilityLabel={t(step === -1 ? 'expenses.previousDay' : 'expenses.nextDay')}
        disabled={!day} onPress={() => onSelect(day)}>
        <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
          <Path d={step === -1 ? 'M13 4l-6 6 6 6' : 'M7 4l6 6-6 6'}
            stroke={day ? theme.green : theme.border} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Pressable>
    );
  };
  const horizontal = (value: number, color: string, dash: string) => (
    <Line x1={left} x2={right} y1={yFor(value)} y2={yFor(value)}
      stroke={color} strokeOpacity={0.75} strokeWidth={1.3} strokeDasharray={dash} />
  );

  return (
    <View style={[styles.plotArea, expanded && styles.expandedPlot]}>
      <View style={[styles.linePlot, expanded && styles.expandedPlot]}
        onLayout={({ nativeEvent: { layout } }) => {
          setSize(current => current.width === layout.width && current.height === layout.height
            ? current : { width: layout.width, height: layout.height });
        }}>
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.green} stopOpacity={0.25} />
              <Stop offset="100%" stopColor={theme.green} stopOpacity={0.01} />
            </LinearGradient>
          </Defs>
          {ticks.map(({ value }) => (
            <Line key={value} x1={left} x2={right} y1={yFor(value)} y2={yFor(value)}
              stroke={theme.border} strokeOpacity={value ? 0.5 : 0.9} strokeWidth={1} />
          ))}
          {ticks.map(({ value, label }) => (
            <SvgText key={value} x={left - 8} y={yFor(value) + 4} textAnchor="end"
              fill={theme.muted} fontSize={10}>{label}</SvgText>
          ))}
          {visible.deviation && data.length ? (
            <Rect x={left} y={yFor(upper)} width={plotWidth}
              height={Math.max(0, yFor(Math.max(0, lower)) - yFor(upper))}
              fill={theme.green} fillOpacity={0.08} />
          ) : null}
          {data.length > 1 ? (
            <Path d={`M${left},${bottom} L${points} L${right},${bottom} Z`} fill={`url(#${gradient})`} />
          ) : null}
          {data.length ? <>
            {visible.deviation ? <>
              {horizontal(upper, theme.green, statisticDashes.deviation)}
              {lower >= 0 ? horizontal(lower, theme.green, statisticDashes.deviation) : null}
            </> : null}
            {visible.mean ? horizontal(mean, theme.greenSoft, statisticDashes.mean) : null}
            {visible.median ? horizontal(median, theme.muted, statisticDashes.median) : null}
          </> : null}
          {points ? <Polyline points={points} fill="none" stroke={theme.green}
            strokeLinejoin="round" strokeWidth={2.5} /> : null}
          {data.length <= 14 ? data.map((day, i) => (
            <Circle key={day.date} cx={xFor(i)} cy={yFor(day.total)} r={3.5}
              fill={theme.green} stroke={theme.background} strokeWidth={1.5} />
          )) : null}
          {selected ? <>
            <Line x1={xFor(index)} x2={xFor(index)} y1={top} y2={bottom} stroke={theme.green}
              strokeWidth={1.2} strokeOpacity={0.65} />
            <Circle cx={xFor(index)} cy={yFor(selected.total)} r={11} fill={theme.green} fillOpacity={0.22} />
            <Circle cx={xFor(index)} cy={yFor(selected.total)} r={5.5} fill={theme.background}
              stroke={theme.green} strokeWidth={3} />
          </> : null}
          {indices.map(i => (
            <SvgText key={i} x={xFor(i)} y={height - 6} fill={theme.muted} fontSize={10} textAnchor="middle">
              {formatDate(new Date(`${data[i].date}T12:00:00`), { month: 'numeric', day: 'numeric' })}
            </SvgText>
          ))}
        </Svg>
        {selected ? (
          <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
            <Pressable style={StyleSheet.absoluteFill} accessibilityRole="adjustable"
              accessibilityLabel={t('expenses.daily')} accessibilityHint={t('expenses.tapDay')}
              accessibilityValue={{ text: describeDay(selected) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={({ nativeEvent }) => {
                const next = index + (nativeEvent.actionName === 'increment' ? 1 : -1);
                if (data[next]) onSelect(data[next]);
              }}
              onPress={event => onSelect(data[chartDayIndex(event.nativeEvent.locationX - left, plotWidth, data.length)])} />
          </View>
        ) : null}
      </View>
      {selected ? (
        <View style={styles.dayStepper}>
          {dayButton(-1)}
          <AppText bold accent style={styles.readout}>{describeDay(selected)}</AppText>
          {dayButton(1)}
        </View>
      ) : <AppText muted style={styles.readout}>{t('expenses.tapDay')}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: 6 },
  plotArea: { gap: 6 },
  linePlot: { direction: 'ltr', overflow: 'hidden', height: 190 },
  expandedPlot: { flex: 1, minHeight: 80 },
  chartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chartTitle: { fontSize: 17, lineHeight: 24, flexShrink: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chartControls: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  statButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingHorizontal: 8, flexGrow: 1, flexShrink: 1, minHeight: 40 },
  statLabel: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
  fullscreen: { flex: 1, padding: 14, gap: 6 },
  dayStepper: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  readout: { fontSize: 13, lineHeight: 20, textAlign: 'center', flexShrink: 1 },
});
