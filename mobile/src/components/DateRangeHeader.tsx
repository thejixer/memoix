import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { calendarParts } from '../calendar';
import { localDateKey } from '../domain';
import { useLocale } from '../locale';
import { animateExpansion } from '../motion';
import { useTheme } from '../theme';
import { Bounds, orderedBounds, periodBounds, periods } from '../timeline';
import { ProfileAction } from './ProfileControls';
import LocalizedDatePicker from './LocalizedDatePicker';
import { AppText } from './ui';

type Props = {
  bounds: Bounds;
  onApply: (bounds: Bounds) => void;
  reducedMotion: boolean;
};

function useRangeLabel({ since, until }: Bounds) {
  const { calendar, formatDate, t } = useLocale();
  const currentYear = calendarParts(calendar, new Date()).year;
  function label(key: string) {
    const date = new Date(key + 'T12:00:00');
    return formatDate(date, {
      month: 'short', day: 'numeric',
      year: calendarParts(calendar, date).year === currentYear ? undefined : 'numeric',
    });
  }
  if (!since && !until) return t('timeline.all');
  if (!since) return t('timeline.untilDate', { date: label(until) });
  if (!until) return t('timeline.sinceDate', { date: label(since) });
  return since === until ? label(since) : label(since) + ' – ' + label(until);
}

export function useCompactHeader(reducedMotion: boolean) {
  const [compact, setCompact] = useState(false);
  function updateCompact(y: number) {
    if (compact ? y < 12 : y > 48) {
      animateExpansion(reducedMotion);
      setCompact(!compact);
    }
  }
  return { compact, updateCompact };
}

export default function DateRangeHeader({ title, compact, ...props }: Props & { title: string; compact: boolean }) {
  const { theme } = useTheme();
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const label = useRangeLabel(props.bounds);
  return (
    <View style={[styles.header, compact && styles.compact]}>
      <AppText bold style={compact ? styles.smallTitle : styles.title}>{title}</AppText>
      <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setOpen(true); }}
        accessibilityLabel={t('common.labelValue', { label: t('timeline.range'), value: label })}
        style={({ pressed }) => [styles.calendar, pressed && styles.pressed]}>
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
          <Path d="M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z"
            stroke={theme.green} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
        <AppText accent style={styles.range}>{label}</AppText>
      </Pressable>
      {open && <DateSheet {...props} close={() => setOpen(false)} />}
    </View>
  );
}

function DateSheet({ bounds, onApply, close, reducedMotion }: Props & { close: () => void }) {
  const { theme, themeName, weekStartsOn } = useTheme();
  const { direction, calendar, formatDate, t } = useLocale();
  const { top, bottom } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const [draft, setDraft] = useState(bounds);
  const [editing, setEditing] = useState<keyof Bounds>();
  const now = new Date();
  const square = theme.terminal && styles.square;
  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'slide'} onRequestClose={close}>
      <View style={[styles.shade, { direction, paddingTop: top + 8 }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <View style={[styles.panel, { backgroundColor: theme.surface, paddingBottom: bottom + 12 },
          theme.terminal && { borderWidth: 1, borderColor: theme.border }, square]}>
          <View style={styles.bar}>
            <AppText bold style={styles.sheetTitle}>{t('timeline.range')}</AppText>
            <ProfileAction name="close" label={t('common.close')} onPress={close} />
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.wrap}>
              {periods.map(period => {
                const next = periodBounds(period, calendar, weekStartsOn, now);
                const selected = draft.since === next.since && draft.until === next.until;
                return (
                  <Pressable key={period} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => setDraft(next)}
                    style={[styles.choice, square, { backgroundColor: selected ? theme.green + '20' : theme.surfaceRaised }]}>
                    <AppText bold={selected} accent={selected}>{t(`timeline.${period}`)}</AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText bold>{t('timeline.custom')}</AppText>
            <View style={styles.wrap}>
              {(['since', 'until'] as const).map(bound => {
                const label = t(`timeline.${bound}`);
                const value = draft[bound] ? formatDate(new Date(draft[bound] + 'T12:00:00')) : '—';
                return (
                  <View key={bound} style={[styles.field, square, { backgroundColor: theme.surfaceRaised,
                    flexBasis: width / fontScale < 385 ? '100%' : '46%' }]}>
                    <Pressable accessibilityRole="button" onPress={() => setEditing(bound)} style={styles.date}
                      accessibilityLabel={t('common.labelValue', { label, value })}>
                      <AppText muted style={styles.caption}>{label}</AppText>
                      <AppText bold>{value}</AppText>
                    </Pressable>
                    {!!draft[bound] && <ProfileAction name="close" label={t('common.clearField', { label })}
                      onPress={() => setDraft(current => ({ ...current, [bound]: '' }))} />}
                  </View>
                );
              })}
            </View>
          </ScrollView>
          {editing && <LocalizedDatePicker label={t(`timeline.${editing}`)} weekStartsOn={weekStartsOn}
            value={draft[editing] ? new Date(draft[editing] + 'T12:00:00') : now}
            onCancel={() => setEditing(undefined)}
            onSelect={date => {
              setDraft(current => ({ ...current, [editing]: localDateKey(date) }));
              setEditing(undefined);
            }} />}
          <Pressable accessibilityRole="button" onPress={() => { onApply(orderedBounds(draft)); close(); }}
            style={({ pressed }) => [styles.apply, square, { backgroundColor: theme.green }, pressed && styles.pressed]}>
            <AppText bold style={{ fontSize: 16, color: themeName === 'Pink' ? theme.black : theme.background }}>
              {t('timeline.apply')}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
    columnGap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  compact: { paddingTop: 0, paddingBottom: 0 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
  smallTitle: { fontSize: 18, lineHeight: 25 },
  calendar: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 7, marginStart: 'auto', maxWidth: '100%' },
  range: { flexShrink: 1, fontSize: 12, lineHeight: 17 },
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  panel: { maxHeight: '100%', paddingHorizontal: 16, paddingTop: 10, borderTopStartRadius: 24, borderTopEndRadius: 24 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { flexShrink: 1, fontSize: 19, lineHeight: 26 },
  content: { paddingTop: 10, gap: 14, paddingBottom: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexBasis: '46%', flexGrow: 1, alignItems: 'center', justifyContent: 'center',
    padding: 10, borderRadius: 12, minHeight: 46 },
  field: { flexDirection: 'row', flexGrow: 1, alignItems: 'center', borderRadius: 12 },
  date: { flex: 1, gap: 2, paddingVertical: 9, paddingStart: 14, paddingEnd: 4 },
  caption: { fontSize: 12, lineHeight: 16 },
  apply: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  square: { borderRadius: 0, borderTopStartRadius: 0, borderTopEndRadius: 0 },
  pressed: { opacity: 0.65 },
});
