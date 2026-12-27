import { useLocale } from '../locale';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { CompositeTotal, DayTotal } from '../domain';
import { useTheme } from '../theme';
import { AppText, Card } from './ui';

type ChartStatistic = 'mean' | 'median' | 'deviation';
type ChartVisibility = Record<ChartStatistic, boolean>;

const statisticDashes: Record<ChartStatistic, string> = {
  mean: '7 4',
  median: '8 3 2 3',
  deviation: '2 4',
};

export function DailyLineChart({
  data,
  selectedDate,
  onSelect,
  mean,
  median,
  standardDeviation,
}: {
  data: DayTotal[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
  mean: number;
  median: number;
  standardDeviation: number;
}) {
  const { formatDate, formatNumber, t } = useLocale();
  const { theme } = useTheme();
  const [visible, setVisible] = useState<ChartVisibility>({
    mean: true, median: true, deviation: false,
  });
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
          onPress={() => setVisible(current => ({ ...current, [stat.key]: !current[stat.key] }))}
          style={[styles.statButton, {
            borderColor: visible[stat.key] ? stat.color : theme.border,
            backgroundColor: visible[stat.key] ? theme.surfaceRaised : theme.surface,
          }]}
        >
          <Svg width={16} height={10}>
            <Line x1={1} x2={15} y1={5} y2={5} stroke={stat.color}
              strokeWidth={2} strokeDasharray={statisticDashes[stat.key]} />
          </Svg>
          <AppText style={styles.statLabel} muted={!visible[stat.key]} numberOfLines={1}>{stat.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
  const plotProps = { data, selectedDate, onSelect, mean, median, standardDeviation, visible };
  const selected = data.find(day => day.date === selectedDate);

  return (
    <Card>
      <View style={styles.chartHeader}>
        <AppText bold accent style={styles.chartTitle}>{t('expenses.daily')}</AppText>
        {controls}
        <Pressable accessibilityRole="button" accessibilityLabel={t('expenses.expandChart')}
          onPress={() => setFullscreen(true)} style={styles.iconButton}>
          <ChartExpandIcon color={theme.green} />
        </Pressable>
      </View>
      <DailyChartPlot {...plotProps} />
      <AppText muted style={styles.chartHint}>{t('expenses.tapDay')}</AppText>
      <Modal visible={fullscreen} animationType="fade" presentationStyle="fullScreen"
        supportedOrientations={['portrait', 'landscape']} onRequestClose={() => void closeFullscreen()}>
        <SafeAreaView style={[styles.fullscreen, { backgroundColor: theme.background }]}>
          <View style={styles.chartHeader}>
            <AppText bold accent style={styles.chartTitle}>{t('expenses.daily')}</AppText>
            {controls}
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button"
                accessibilityLabel={t(landscape ? 'expenses.usePortrait' : 'expenses.useLandscape')}
                onPress={() => void rotateFullscreen()} style={styles.iconButton}>
                <ChartRotateIcon color={theme.green} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('expenses.closeChart')}
                onPress={() => void closeFullscreen()} style={styles.iconButton}>
                <ChartExpandIcon color={theme.green} collapse />
              </Pressable>
            </View>
          </View>
          <DailyChartPlot {...plotProps} expanded />
          {selected ? (
            <AppText muted>
              {t('common.labelValue', {
                label: formatDate(new Date(`${selected.date}T12:00:00`)),
                value: formatNumber(selected.total, { maximumFractionDigits: 2 }),
              })}
            </AppText>
          ) : <AppText muted>{t('expenses.tapDay')}</AppText>}
        </SafeAreaView>
      </Modal>
    </Card>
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
  onSelect: (date: string) => void;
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
  const width = size.width || Math.max(1, window.width - 64);
  const height = expanded ? size.height || 190 : 190;
  const padding = { left: 36, right: 12, top: 14, bottom: 30 };
  const upper = mean + standardDeviation;
  const lower = mean - standardDeviation;
  const maximum = Math.max(1, visible.deviation ? upper : 0,
    ...data.map(item => item.total), visible.median ? median : 0, visible.mean ? mean : 0);
  const yFor = (value: number) => height - padding.bottom -
    (value / maximum) * Math.max(0, height - padding.top - padding.bottom);
  const coordinates = data.map((item, index) => {
    const ratio = data.length <= 1 ? 0.5 : index / (data.length - 1);
    return {
      ...item,
      x: padding.left + ratio * Math.max(0, width - padding.left - padding.right),
      y: yFor(item.total),
    };
  });
  const points = coordinates.map(point => `${point.x},${point.y}`).join(' ');
  const labels = data.length <= 7 ? coordinates :
    coordinates.filter((_, index) => index % Math.ceil(data.length / 7) === 0);
  const left = padding.left;
  const right = Math.max(left, width - padding.right);
  const horizontal = (value: number, color: string, dash: string) => (
    <Line x1={left} x2={right} y1={yFor(value)} y2={yFor(value)}
      stroke={color} strokeWidth={1.8} strokeDasharray={dash} />
  );

  return (
    <View style={[styles.linePlot, expanded && styles.expandedPlot]}
      onLayout={event => {
        const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout;
        setSize(current => current.width === nextWidth && current.height === nextHeight
          ? current : { width: nextWidth, height: nextHeight });
      }}>
      <Svg width={width} height={height}>
        {visible.deviation && data.length ? (
          <Rect x={left} y={yFor(upper)} width={right - left}
            height={Math.max(0, yFor(Math.max(0, lower)) - yFor(upper))}
            fill={theme.green} fillOpacity={0.10} />
        ) : null}
        <Line x1={left} y1={height - padding.bottom} x2={right}
          y2={height - padding.bottom} stroke={theme.border} strokeWidth={1} />
        <Line x1={left} y1={padding.top} x2={left} y2={height - padding.bottom}
          stroke={theme.border} strokeWidth={1} />
        {[0, maximum / 2, maximum].map(value => (
          <SvgText key={value} x={left - 4} y={yFor(value) + 3} textAnchor="end"
            fill={theme.muted} fontSize={8}>
            {formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 })}
          </SvgText>
        ))}
        {data.length ? <>
          {visible.deviation ? <>
            {horizontal(upper, theme.green, statisticDashes.deviation)}
            {lower >= 0 ? horizontal(lower, theme.green, statisticDashes.deviation) : null}
          </> : null}
          {visible.mean ? horizontal(mean, theme.greenSoft, statisticDashes.mean) : null}
          {visible.median ? horizontal(median, theme.muted, statisticDashes.median) : null}
        </> : null}
        {points ? <Polyline points={points} fill="none" stroke={theme.green} strokeWidth={2} /> : null}
        {coordinates.map(point => (
          <Circle key={point.date} cx={point.x} cy={point.y}
            r={selectedDate === point.date ? 6 : 4}
            fill={selectedDate === point.date ? theme.white : theme.green}
            stroke={theme.background} strokeWidth={2} />
        ))}
        {labels.map(point => (
          <SvgText key={`label-${point.date}`} x={point.x} y={height - 8}
            fill={theme.muted} fontSize={9} textAnchor="middle">
            {formatDate(new Date(`${point.date}T12:00:00`), { month: 'numeric', day: 'numeric' })}
          </SvgText>
        ))}
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        {coordinates.map((point, index) => {
          const hitLeft = index === 0 ? left : (coordinates[index - 1].x + point.x) / 2;
          const hitRight = index === coordinates.length - 1 ? right :
            (point.x + coordinates[index + 1].x) / 2;
          return (
            <Pressable key={`touch-${point.date}`} accessibilityRole="button"
              accessibilityLabel={t('common.labelValue', {
                label: formatDate(new Date(`${point.date}T12:00:00`)),
                value: formatNumber(point.total, { maximumFractionDigits: 2 }),
              })}
              onPress={() => onSelect(point.date)}
              style={{ position: 'absolute', left: hitLeft, top: padding.top,
                width: hitRight - hitLeft, height: Math.max(0, height - padding.top - padding.bottom) }} />
          );
        })}
      </View>
    </View>
  );
}

export function CompositeBarChart({
  title,
  data,
}: {
  title: string;
  data: CompositeTotal[];
}) {
  const { formatNumber, t } = useLocale();
  const { theme } = useTheme();
  const max = Math.max(1, ...data.map(item => item.total));
  const rows = useMemo(() => data.slice(0, 20), [data]);
  return (
    <Card>
      <AppText bold accent>{title}</AppText>
      {rows.length ? (
        rows.map(item => (
          <View key={item.label} style={styles.barRow}>
            <AppText style={styles.barLabel} numberOfLines={1}>{item.label}</AppText>
            <View style={[styles.barTrack, { backgroundColor: theme.surfaceRaised }, theme.terminal && styles.terminalBarTrack]}>
              <View
                style={[
                  styles.barFill,
                  theme.terminal && styles.terminalBarTrack,
                  {
                    width: `${Math.max(3, (item.total / max) * 100)}%`,
                    backgroundColor: theme.green,
                    ...(theme.terminal ? styles.terminalBarGlow : {}),
                  },
                ]}
              />
            </View>
            <AppText muted style={styles.barValue}>{formatNumber(item.total, { maximumFractionDigits: 2 })}</AppText>
          </View>
        ))
      ) : (
        <AppText muted>{t('expenses.noTagged')}</AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  linePlot: { direction: 'ltr', overflow: 'hidden' },
  expandedPlot: { flex: 1, minHeight: 100 },
  chartHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: 'space-between', columnGap: 4, rowGap: 4 },
  chartTitle: { fontSize: 10, letterSpacing: 0 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  chartControls: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statButton: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 3,
    minHeight: 28, borderWidth: 1, borderRadius: 5 },
  statLabel: { fontSize: 9, letterSpacing: 0 },
  fullscreen: { flex: 1, padding: 16, gap: 10 },
  chartHint: { fontSize: 10 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  barLabel: { width: '34%', fontSize: 10 },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  terminalBarTrack: { borderRadius: 0 },
  terminalBarGlow: {
    shadowColor: '#33FF33',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 4,
    elevation: 2,
  },
  barFill: { height: '100%', borderRadius: 5 },
  barValue: { width: 74, textAlign: 'right', fontSize: 10 },
});
