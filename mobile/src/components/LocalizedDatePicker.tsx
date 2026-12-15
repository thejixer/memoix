import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { displayAmount, normalizeDigits, useLocale, weekdayDate } from '../locale';
import { useTheme } from '../theme';

type Props = {
  label: string;
  value: Date;
  mode?: 'date' | 'time';
  weekStartsOn?: number;
  onCancel: () => void;
  onSelect: (date: Date) => void;
};

function withDate(value: Date, year: number, month: number, day: number) {
  const date = new Date(value);
  date.setFullYear(year, month, day);
  return date;
}

export default function LocalizedDatePicker({
  label,
  value,
  mode = 'date',
  weekStartsOn = 0,
  onCancel,
  onSelect,
}: Props) {
  const { direction, uses12HourTime, formatDate, formatNumber, t } = useLocale();
  const { theme } = useTheme();
  const rtl = direction === 'rtl';
  const [selected, setSelected] = useState(value);
  const [month, setMonth] = useState(() => withDate(value, value.getFullYear(), value.getMonth(), 1));
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpYear, setJumpYear] = useState(() => String(value.getFullYear()));
  const [jumpMonth, setJumpMonth] = useState(value.getMonth());
  const [hour, setHour] = useState(() => String(
    uses12HourTime ? (value.getHours() % 12 || 12) : value.getHours(),
  ).padStart(2, '0'));
  const [minute, setMinute] = useState(() => String(value.getMinutes()).padStart(2, '0'));
  const [afternoon, setAfternoon] = useState(value.getHours() >= 12);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const weekdayOffset = (month.getDay() - weekStartsOn + 7) % 7;
  const monthDays = withDate(month, year, monthIndex + 1, 0).getDate();
  const validJumpYear = /^\d{1,4}$/.test(jumpYear) && Number(jumpYear) > 0;
  const validTime = hour !== '' && minute !== '' && Number(minute) < 60 &&
    (uses12HourTime ? Number(hour) >= 1 && Number(hour) <= 12 : Number(hour) < 24);

  function save() {
    if (mode === 'date') {
      onSelect(selected);
    } else if (validTime) {
      const next = new Date(value);
      const hours = uses12HourTime ? Number(hour) % 12 + (afternoon ? 12 : 0) : Number(hour);
      next.setHours(hours, Number(minute));
      onSelect(next);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={jumpOpen ? () => setJumpOpen(false) : onCancel} supportedOrientations={['portrait']}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View accessibilityViewIsModal style={[styles.panel, { direction, backgroundColor: theme.surface, borderColor: theme.border }]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={[styles.heading, { color: theme.white, writingDirection: direction, textAlign: 'left' }]}>{label}</Text>
            {mode === 'time' ? (
              <>
                <View style={styles.row}>
                  <PickerInput label={t('picker.hour')} value={hour} maxLength={2} onChange={setHour} />
                  <PickerInput label={t('picker.minute')} value={minute} maxLength={2} onChange={setMinute} />
                </View>
                {uses12HourTime && (
                  <View style={styles.row}>
                    <PickerButton title={t('picker.am')} selected={!afternoon} onPress={() => setAfternoon(false)} />
                    <PickerButton title={t('picker.pm')} selected={afternoon} onPress={() => setAfternoon(true)} />
                  </View>
                )}
                {!validTime && (
                  <Text accessibilityLiveRegion="polite" style={{ color: theme.danger }}>{t('picker.invalidTime')}</Text>
                )}
              </>
            ) : jumpOpen ? (
              <>
                <PickerInput label={t('picker.year')} value={jumpYear} maxLength={4} onChange={setJumpYear} />
                {!validJumpYear && (
                  <Text accessibilityLiveRegion="polite" style={{ color: theme.danger }}>{t('picker.invalidYear')}</Text>
                )}
                <View style={styles.monthGrid}>
                  {Array.from({ length: 12 }, (_, index) => (
                    <View key={index} style={styles.monthCell}>
                      <PickerButton
                        title={formatDate(withDate(month, 2024, index, 1), { month: 'short' })}
                        selected={jumpMonth === index}
                        onPress={() => setJumpMonth(index)}
                      />
                    </View>
                  ))}
                </View>
                <View style={styles.actions}>
                  <PickerButton title={t('common.cancel')} onPress={() => setJumpOpen(false)} />
                  <PickerButton title={t('common.done')} disabled={!validJumpYear} onPress={() => {
                    setMonth(withDate(month, Number(jumpYear), jumpMonth, 1));
                    setJumpOpen(false);
                  }} />
                </View>
              </>
            ) : (
              <>
                <View style={styles.navigation}>
                  <PickerButton title={rtl ? '›' : '‹'} label={t('picker.previousMonth')} disabled={year === 1 && monthIndex === 0} onPress={() => setMonth(withDate(month, year, monthIndex - 1, 1))} />
                  <PickerButton
                    title={formatDate(month, { month: 'long', year: 'numeric' })}
                    label={t('common.labelValue', { label: t('picker.monthAndYear'), value: formatDate(month, { month: 'long', year: 'numeric' }) })}
                    onPress={() => {
                      setJumpYear(String(year));
                      setJumpMonth(monthIndex);
                      setJumpOpen(true);
                    }}
                  />
                  <PickerButton title={rtl ? '‹' : '›'} label={t('picker.nextMonth')} disabled={year === 9999 && monthIndex === 11} onPress={() => setMonth(withDate(month, year, monthIndex + 1, 1))} />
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
                      const date = withDate(value, year, monthIndex, day);
                      const isSelected = selected.getFullYear() === year && selected.getMonth() === monthIndex && selected.getDate() === day;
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
                <PickerButton title={t('common.save')} disabled={mode === 'time' && !validTime} onPress={save} />
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PickerInput({ label, value, maxLength, onChange }: {
  label: string;
  value: string;
  maxLength: number;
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
        maxLength={maxLength}
        selectTextOnFocus
        value={displayAmount(value, language).replace(/[٬,]/g, '')}
        onChangeText={text => onChange(normalizeDigits(text).replace(/[^\d]/g, ''))}
        style={[styles.input, { color: theme.white, borderColor: theme.border, backgroundColor: theme.background }]}
      />
    </View>
  );
}

function PickerButton({ title, label, onPress, selected, disabled }: {
  title: string;
  label?: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, selected && { backgroundColor: theme.green }, (pressed || disabled) && styles.dimmed]}
    >
      <Text style={[styles.buttonText, { color: selected ? theme.black : theme.green }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0009', justifyContent: 'center', padding: 18 },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 420, maxHeight: '94%', borderWidth: 1, borderRadius: 16 },
  content: { padding: 14, gap: 8 },
  heading: { fontSize: 17, fontWeight: '700' },
  navigation: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gridRow: { flexDirection: 'row' },
  dayCell: { flex: 1, minWidth: 0 },
  weekday: { textAlign: 'center', fontSize: 12 },
  row: { flexDirection: 'row', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: { width: '33.33%' },
  button: { minHeight: 44, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  buttonText: { textAlign: 'center', fontWeight: '600', fontSize: 13 },
  dimmed: { opacity: 0.4 },
  inputField: { flex: 1, gap: 4, minWidth: 0 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, textAlign: 'center', writingDirection: 'ltr' },
});
