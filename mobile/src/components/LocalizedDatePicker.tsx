import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { calendarDate, calendarParts, daysInMonth, lastYear } from '../calendar';
import { displayAmount, normalizeDigits, useLocale, weekdayDate } from '../locale';
import { useTheme } from '../theme';

type Props = {
  label: string;
  value: Date;
  weekStartsOn?: number;
  onCancel: () => void;
  onSelect: (date: Date) => void;
};

export default function LocalizedDatePicker({
  label,
  value,
  weekStartsOn = 0,
  onCancel,
  onSelect,
}: Props) {
  const locale = useLocale();
  const { direction, formatNumber, t } = locale;
  const { theme } = useTheme();
  const rtl = direction === 'rtl';
  const [selected, setSelected] = useState(value);
  const [view, setView] = useState(() => calendarParts(locale.calendar, value));
  const { calendar, year, month } = view;
  const fallback = calendar !== locale.calendar;
  const formatDate = fallback ? locale.formatGregorian : locale.formatDate;
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpYear, setJumpYear] = useState(() => String(year));
  const [jumpMonth, setJumpMonth] = useState(month);
  const first = calendarDate(calendar, year, month, 1);
  const heading = formatDate(first, { month: 'long', year: 'numeric' });
  const weekdayOffset = (first.getDay() - weekStartsOn + 7) % 7;
  const monthDays = daysInMonth(calendar, year, month);
  const maximum = lastYear[calendar];
  const validJumpYear = /^\d{1,4}$/.test(jumpYear) && Number(jumpYear) > 0 && Number(jumpYear) <= maximum;
  const selection = calendarParts(calendar, selected);
  const moveMonth = (step: -1 | 1) => {
    const next = month + step;
    setView({ ...view, year: next < 1 || next > 12 ? year + step : year, month: (next + 11) % 12 + 1 });
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={jumpOpen ? () => setJumpOpen(false) : onCancel} supportedOrientations={['portrait']}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View accessibilityViewIsModal style={[styles.panel, { direction, backgroundColor: theme.surface, borderColor: theme.border }, theme.terminal && styles.terminalPanel]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.white, writingDirection: direction, textAlign: 'left' }]}>{fallback ? `${label} (${t('calendar.gregorian')})` : label}</Text>
            {jumpOpen ? (
              <>
                <YearInput label={t('picker.year')} value={jumpYear} onChange={setJumpYear} />
                {!validJumpYear && (
                  <Text accessibilityLiveRegion="polite" style={{ color: theme.danger }}>{t('picker.invalidYear', { maximum: formatNumber(maximum, { useGrouping: false }) })}</Text>
                )}
                <View style={styles.monthGrid}>
                  {Array.from({ length: 12 }, (_, index) => (
                    <View key={index} style={styles.monthCell}>
                      <PickerButton
                        title={formatDate(calendarDate(calendar, year, index + 1, 1), { month: calendar === 'shamsi' ? 'long' : 'short' })}
                        selected={jumpMonth === index + 1}
                        onPress={() => setJumpMonth(index + 1)}
                      />
                    </View>
                  ))}
                </View>
                <View style={styles.actions}>
                  <PickerButton title={t('common.cancel')} onPress={() => setJumpOpen(false)} />
                  <PickerButton title={t('common.done')} disabled={!validJumpYear} onPress={() => {
                    setView({ ...view, year: Number(jumpYear), month: jumpMonth });
                    setJumpOpen(false);
                  }} />
                </View>
              </>
            ) : (
              <>
                <View style={styles.navigation}>
                  <PickerButton monthNavigation title={rtl ? '›' : '‹'} label={t('picker.previousMonth')} disabled={year === 1 && month === 1} onPress={() => moveMonth(-1)} />
                  <PickerButton
                    title={heading}
                    label={t('common.labelValue', { label: t('picker.monthAndYear'), value: heading })}
                    onPress={() => {
                      setJumpYear(String(year));
                      setJumpMonth(month);
                      setJumpOpen(true);
                    }}
                  />
                  <PickerButton monthNavigation title={rtl ? '‹' : '›'} label={t('picker.nextMonth')} disabled={year === maximum && month === 12} onPress={() => moveMonth(1)} />
                </View>
                <View style={styles.gridRow}>
                  {Array.from({ length: 7 }, (_, index) => (
                    <Text key={index} style={[styles.dayCell, styles.weekday, { color: theme.muted }]}>
                      {formatDate(weekdayDate((weekStartsOn + index) % 7), { weekday: 'narrow' })}
                    </Text>
                  ))}
                </View>
                {Array.from({ length: Math.ceil((weekdayOffset + monthDays) / 7) }, (_, row) => (
                  <View key={row} style={styles.gridRow}>
                    {Array.from({ length: 7 }, (_, column) => {
                      const day = row * 7 + column - weekdayOffset + 1;
                      if (day < 1 || day > monthDays) return <View key={column} style={styles.dayCell} />;
                      const date = calendarDate(calendar, year, month, day, value);
                      const isSelected = selection.year === year && selection.month === month && selection.day === day;
                      return (
                        <View key={column} style={styles.dayCell}>
                          <PickerButton
                            title={formatNumber(day)}
                            label={formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                            selected={isSelected}
                            onPress={() => setSelected(date)}
                          />
                        </View>
                      );
                    })}
                  </View>
                ))}
              </>
            )}
            {!jumpOpen && (
              <View style={styles.actions}>
                <PickerButton title={t('common.cancel')} onPress={onCancel} />
                <PickerButton title={t('common.save')} onPress={() => onSelect(selected)} />
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function YearInput({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { direction, language } = useLocale();
  const { theme } = useTheme();
  return (
    <View style={styles.inputField}>
      <Text style={{ color: theme.muted, writingDirection: direction, textAlign: 'left' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType="number-pad"
        maxLength={4}
        selectTextOnFocus
        value={displayAmount(value, language).replace(/[٬,]/g, '')}
        onChangeText={text => onChange(normalizeDigits(text).replace(/[^\d]/g, ''))}
        style={[styles.input, theme.terminal && styles.terminalButton, { color: theme.white, borderColor: theme.border, backgroundColor: theme.background }]}
      />
    </View>
  );
}

function PickerButton({ title, label, onPress, selected, disabled, monthNavigation }: {
  title: string;
  label?: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  monthNavigation?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, monthNavigation && styles.monthNavigationButton, theme.terminal && styles.terminalButton, selected && { backgroundColor: theme.green }, (pressed || disabled) && styles.dimmed]}
    >
      <Text style={[styles.buttonText, monthNavigation && styles.monthNavigationText, { color: selected ? theme.black : theme.green }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0009', justifyContent: 'center', padding: 18 },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 420, maxHeight: '94%', borderWidth: 1, borderRadius: 16 },
  terminalPanel: { borderRadius: 0, shadowColor: '#33FF33', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.16, shadowRadius: 5, elevation: 3 },
  content: { padding: 14, gap: 8 },
  heading: { fontSize: 17, fontWeight: '700' },
  navigation: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gridRow: { flexDirection: 'row' },
  dayCell: { flex: 1, minWidth: 0 },
  weekday: { textAlign: 'center', fontSize: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: { width: '33.33%' },
  button: { minHeight: 44, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  monthNavigationButton: { minWidth: 48, minHeight: 48 },
  terminalButton: { borderRadius: 0 },
  buttonText: { textAlign: 'center', fontWeight: '600', fontSize: 13 },
  monthNavigationText: { fontSize: 24, writingDirection: 'ltr' },
  dimmed: { opacity: 0.4 },
  inputField: { flex: 1, gap: 4, minWidth: 0 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, textAlign: 'center', writingDirection: 'ltr' },
});
