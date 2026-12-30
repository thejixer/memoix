import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, ScrollViewInstance, StyleSheet,
  Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { calendarDate, calendarParts, lastYear } from '../calendar';
import { adjacentMonth, PickerMonth, pickerWeeks, todayWithTime } from '../datePicker';
import { normalizeDigits, useLocale, weekdayDate } from '../locale';
import { useReducedMotion } from '../motion';
import { useTheme } from '../theme';

type Props = {
  label: string;
  value: Date;
  weekStartsOn?: number;
  onCancel: () => void;
  onSelect: (date: Date) => void;
};

export default function LocalizedDatePicker({ label, value, weekStartsOn = 0, onCancel, onSelect }: Props) {
  const { direction, calendar, t } = useLocale();
  const { theme } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState(value);
  const [view, setView] = useState<PickerMonth>(() => calendarParts(calendar, value));
  const [jumpOpen, setJumpOpen] = useState(false);
  const back = () => setJumpOpen(false);
  const title = jumpOpen ? t('picker.monthTitle') : label;
  const rowHeight = Math.max(46, Math.ceil(32 * fontScale));
  // Insets, title, navigation, weekdays, Today and Save stay outside the scrolling grid.
  const panelHeight = 24 + 48 + 52 + 32 + 6 * rowHeight + 46 + 54;
  const topGap = Math.max(8, Math.min(96, (height - top - bottom - panelHeight) / 3));

  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={jumpOpen ? back : onCancel}
      supportedOrientations={['portrait']}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.frame, { paddingTop: top + topGap, paddingBottom: bottom + 8 }]}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onCancel} />
          <View accessibilityViewIsModal style={[styles.panel, {
            direction, height: panelHeight, backgroundColor: theme.surface, borderColor: theme.border,
          }, theme.terminal && styles.square]}>
            <View style={styles.bar}>
              {jumpOpen && <IconButton icon="back" label={t('common.back')} onPress={back} />}
              <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
                style={[styles.title, { color: theme.white, fontFamily: theme.fontBold, writingDirection: direction }]}>
                {view.calendar === calendar ? title : `${title} (${t('calendar.gregorian')})`}
              </Text>
              <IconButton icon="close" label={t('common.close')} onPress={onCancel} />
            </View>
            {jumpOpen ? (
              <MonthPicker view={view} onDone={next => { setView(next); back(); }} />
            ) : (
              <>
                <DayPicker view={view} onBrowse={setView} onJump={() => setJumpOpen(true)}
                  weekStartsOn={weekStartsOn} rowHeight={rowHeight} value={value}
                  selected={selected} onPick={setSelected} />
                <PrimaryAction title={t('common.save')} onPress={() => onSelect(selected)} />
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function DayPicker({ view, onBrowse, onJump, weekStartsOn, rowHeight, value, selected, onPick }: {
  view: PickerMonth;
  onBrowse: (month: PickerMonth) => void;
  onJump: () => void;
  weekStartsOn: number;
  rowHeight: number;
  value: Date;
  selected: Date;
  onPick: (date: Date) => void;
}) {
  const locale = useLocale();
  const { t, formatNumber, language } = locale;
  const { theme } = useTheme();
  const { calendar, year, month } = view;
  const formatDate = calendar === locale.calendar ? locale.formatDate : locale.formatGregorian;
  const heading = formatDate(calendarDate(calendar, year, month, 1), { month: 'long', year: 'numeric' });
  const previous = adjacentMonth(view, -1);
  const next = adjacentMonth(view, 1);
  const today = useToday();
  const weeks = pickerWeeks(view, weekStartsOn, selected, today);
  const grid = useRef<ScrollViewInstance>(null);

  function selectToday() {
    const now = new Date();
    const date = todayWithTime(value, now);
    const target = calendarParts(locale.calendar, date);
    onPick(date);
    onBrowse(target);
    // All months have the same scroll extent, even before the new month renders.
    const row = pickerWeeks(target, weekStartsOn, date, now).findIndex(week => week.some(cell => cell?.today));
    grid.current?.scrollTo({ y: Math.max(0, row - 1) * rowHeight, animated: false });
  }

  return (
    <>
      <View style={styles.navigation}>
        <IconButton icon="previous" label={t('picker.previousMonth')} disabled={!previous}
          onPress={() => previous && onBrowse(previous)} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.labelValue', { label: t('picker.monthAndYear'), value: heading })}
          onPress={onJump} style={({ pressed }) => [styles.monthButton, pressed && styles.pressed]}>
          <Text numberOfLines={1} adjustsFontSizeToFit
            style={[styles.monthHeading, { color: theme.white, fontFamily: theme.fontBold, writingDirection: locale.direction }]}>
            {heading}
          </Text>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" accessible={false}>
            <Path d="M6 9l6 6 6-6" stroke={theme.green} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
        <IconButton icon="next" label={t('picker.nextMonth')} disabled={!next} onPress={() => next && onBrowse(next)} />
      </View>
      <View style={styles.weekdays}>
        {Array.from({ length: 7 }, (_, index) => {
          const day = weekdayDate((weekStartsOn + index) % 7);
          const short = formatDate(day, { weekday: language === 'fa' ? 'narrow' : 'short' });
          return (
            <Text key={index} accessible={false} numberOfLines={1} adjustsFontSizeToFit
              style={[styles.weekday, { color: theme.muted, fontFamily: theme.fontBold }]}>
              {short.slice(0, 2)}
            </Text>
          );
        })}
      </View>
      <ScrollView ref={grid} style={styles.body} bounces={false}>
        {weeks.map((week, row) => (
          <View key={row} style={[styles.row, { height: rowHeight }]}>
            {week.map((cell, column) => {
              if (!cell) return <View key={column} style={styles.cell} />;
              const date = calendarDate(calendar, year, month, cell.day, value);
              const label = formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
              return (
                <Pressable key={column} accessibilityRole="button" accessibilityState={{ selected: cell.selected }}
                  accessibilityLabel={cell.today ? t('common.labelValue', { label: t('timeline.today'), value: label }) : label}
                  onPress={() => onPick(date)} style={({ pressed }) => [styles.cell, pressed && styles.dayPressed]}>
                  <DayNumber selected={cell.selected} current={cell.today} title={formatNumber(cell.day)} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
      <Pressable accessibilityRole="button" onPress={selectToday}
        style={({ pressed }) => [styles.today, pressed && styles.pressed]}>
        <Text style={[styles.bold, { color: theme.green, fontFamily: theme.fontBold }]}>{t('timeline.today')}</Text>
      </Pressable>
    </>
  );
}

function MonthPicker({ view, onDone }: { view: PickerMonth; onDone: (next: PickerMonth) => void }) {
  const locale = useLocale();
  const { direction, formatNumber, t } = locale;
  const { theme } = useTheme();
  const { calendar } = view;
  const [year, setYear] = useState(String(view.year));
  const [month, setMonth] = useState(view.month);
  const maximum = lastYear[calendar];
  const valid = Number(year) > 0 && Number(year) <= maximum;
  const today = calendarParts(calendar, useToday());
  const formatDate = calendar === locale.calendar ? locale.formatDate : locale.formatGregorian;
  const done = () => {
    if (valid) onDone({ calendar, year: Number(year), month });
  };

  return (
    <>
      <ScrollView style={styles.body} keyboardShouldPersistTaps="handled" bounces={false}
        contentContainerStyle={styles.monthContent}>
        <View style={styles.yearRow}>
          <Text style={[styles.caption, { color: theme.muted, fontFamily: theme.font, writingDirection: direction }]}>
            {t('picker.year')}
          </Text>
          <TextInput accessibilityLabel={t('picker.year')} keyboardType="number-pad" maxLength={4}
            selectTextOnFocus value={year.replace(/\d/g, digit => formatNumber(Number(digit)))}
            onChangeText={text => setYear(normalizeDigits(text).replace(/[^0-9]/g, ''))}
            style={[styles.yearInput, theme.terminal && styles.square, {
              color: theme.white, fontFamily: theme.fontBold, backgroundColor: theme.surfaceRaised,
              borderColor: valid ? theme.border : theme.danger,
            }]} />
        </View>
        {!valid && (
          <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, writingDirection: direction }}>
            {t('picker.invalidYear', { maximum: formatNumber(maximum, { useGrouping: false }) })}
          </Text>
        )}
        <View style={styles.monthGrid}>
          {Array.from({ length: 12 }, (_, index) => {
            const number = index + 1;
            const date = calendarDate(calendar, view.year, number, 1);
            const current = today.year === Number(year) && today.month === number;
            const name = formatDate(date, { month: 'long' });
            return (
              <Pressable key={number} accessibilityRole="button" accessibilityState={{ selected: number === month }}
                accessibilityLabel={current ? t('common.labelValue', { label: t('picker.currentMonth'), value: name }) : name}
                onPress={() => setMonth(number)} style={({ pressed }) => [styles.monthCell, pressed && styles.pressed]}>
                <MonthChoice selected={number === month} current={current}
                  title={calendar === 'shamsi' ? name : formatDate(date, { month: 'short' })} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <PrimaryAction title={t('common.done')} disabled={!valid} onPress={done} />
    </>
  );
}

function useToday() {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const midnight = new Date(today);
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setToday(new Date()), midnight.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [today]);
  return today;
}

type ChoiceProps = { title: string; selected: boolean; current: boolean };

function DayNumber({ title, selected, current }: ChoiceProps) {
  const { theme, themeName } = useTheme();
  const contrast = themeName === 'Light' || themeName === 'Pink' ? '#FFFFFF' : theme.black;
  const color = selected ? contrast : current ? theme.green : theme.white;
  return (
    <View pointerEvents="none" style={styles.dayNumber}>
      {(selected || current) && (
        <Svg width="100%" height="100%" viewBox="0 0 42 42" preserveAspectRatio="xMidYMid meet"
          style={StyleSheet.absoluteFill} accessible={false}>
          {current && <Circle cx={21} cy={21} r={20} fill="none" stroke={theme.green} strokeWidth={1.5} />}
          {selected && <Circle cx={21} cy={21} r={17} fill={theme.green} />}
        </Svg>
      )}
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.number, {
        color, fontFamily: selected || current ? theme.fontBold : theme.font,
        fontWeight: selected || current ? '700' : '500',
      }]}>{title}</Text>
    </View>
  );
}

function MonthChoice({ title, selected, current }: ChoiceProps) {
  const { theme, themeName } = useTheme();
  const square = theme.terminal && styles.square;
  const contrast = themeName === 'Pink' ? theme.black : theme.background;
  return (
    <View pointerEvents="none" style={[styles.monthRing, square,
      { borderColor: current ? theme.green : 'transparent' }]}>
      <View style={[styles.monthFill, square, { backgroundColor: selected ? theme.green : theme.surfaceRaised }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.monthText, {
          color: selected ? contrast : current ? theme.green : theme.white,
          fontFamily: selected || current ? theme.fontBold : theme.font,
          fontWeight: selected || current ? '700' : '500',
        }]}>{title}</Text>
      </View>
    </View>
  );
}

function PrimaryAction({ title, onPress, disabled = false }: {
  title: string; onPress: () => void; disabled?: boolean;
}) {
  const { theme, themeName } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: theme.green }, theme.terminal && styles.square,
        (pressed || disabled) && styles.pressed]}>
      <Text style={[styles.bold, { color: themeName === 'Pink' ? theme.black : theme.background, fontFamily: theme.fontBold }]}>
        {title}
      </Text>
    </Pressable>
  );
}

function IconButton({ icon, label, onPress, disabled = false }: {
  icon: 'previous' | 'next' | 'back' | 'close'; label: string; onPress: () => void; disabled?: boolean;
}) {
  const { direction } = useLocale();
  const { theme } = useTheme();
  const navigation = icon === 'previous' || icon === 'next';
  const paths = {
    close: 'M5 5l14 14M5 19 19 5',
    back: 'M20 12H4m7-7-7 7 7 7',
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.icon,
        { opacity: disabled ? 0.3 : pressed ? 0.55 : 1 }]}>
      <View style={[styles.iconFace, navigation && { backgroundColor: theme.surfaceRaised }, theme.terminal && styles.square]}>
        <Svg width={21} height={21} viewBox="0 0 24 24" fill="none" accessible={false}
          style={direction === 'rtl' ? { transform: [{ scaleX: -1 }] } : undefined}>
          <Path d={paths[icon]} stroke={navigation ? theme.green : theme.white}
            strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0008' },
  frame: { flex: 1, paddingHorizontal: 12, alignItems: 'center' },
  panel: {
    width: '100%', maxWidth: 420, maxHeight: '100%', borderWidth: 1, borderRadius: 24,
    paddingHorizontal: 12, paddingTop: 6, paddingBottom: 16,
  },
  bar: { flexDirection: 'row', alignItems: 'center', height: 48 },
  title: { flex: 1, fontSize: 19, fontWeight: '700', textAlign: 'left', marginStart: 6 },
  navigation: { flexDirection: 'row', alignItems: 'center', height: 52 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  iconFace: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  monthButton: { flex: 1, height: 48, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  monthHeading: { flexShrink: 1, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  weekdays: { flexDirection: 'row', height: 32, alignItems: 'center' },
  weekday: { flex: 1, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  body: { flex: 1 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { width: 42, height: 42, maxWidth: '100%', alignItems: 'center', justifyContent: 'center' },
  dayPressed: { transform: [{ scale: 0.92 }] },
  number: { maxWidth: '76%', maxHeight: '76%', fontSize: 16, textAlign: 'center', fontVariant: ['tabular-nums'] },
  monthRing: { width: '100%', borderRadius: 15, borderWidth: 1.5, padding: 2 },
  monthFill: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, minHeight: 48, paddingHorizontal: 3 },
  monthText: { fontSize: 14, textAlign: 'center' },
  today: { minHeight: 46, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', paddingHorizontal: 22 },
  primary: { marginHorizontal: 4, marginTop: 6, minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bold: { fontSize: 16, fontWeight: '700' },
  monthContent: { paddingHorizontal: 4, paddingTop: 4, paddingBottom: 12, gap: 6 },
  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  caption: { fontSize: 15, fontWeight: '600', textAlign: 'left' },
  yearInput: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 19,
    fontWeight: '700', textAlign: 'center', writingDirection: 'ltr' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginTop: 10, rowGap: 5 },
  monthCell: { width: '33.33%' },
  square: { borderRadius: 0 },
  pressed: { opacity: 0.55 },
});
