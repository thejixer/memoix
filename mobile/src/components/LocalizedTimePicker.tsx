import { useRef, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, TextInputInstance, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { normalizeDigits, useLocale } from '../locale';
import { useReducedMotion } from '../motion';
import { useTheme } from '../theme';
import { adjustPart, readTime, timeDraft, TimePart } from '../timePicker';
import ClockDial from './ClockDial';

type Props = {
  label: string;
  value: Date;
  use24: boolean;
  onCancel: () => void;
  onSelect: (date: Date) => void;
};

export default function LocalizedTimePicker({ label, value, use24: device24, onCancel, onSelect }: Props) {
  const { t, direction, formatNumber } = useLocale();
  const { theme, themeName } = useTheme();
  const reducedMotion = useReducedMotion();
  // Keep the draft in the format it opened with if the system preference changes.
  const [use24] = useState(device24);
  const [draft, setDraft] = useState(() => timeDraft(value, use24));
  const [part, setPart] = useState<TimePart>('hour');
  const [keyboard, setKeyboard] = useState(false);
  const minuteInput = useRef<TextInputInstance>(null);
  const { date, hourValid, minuteValid } = readTime(value, draft, use24);
  const error = !hourValid || !minuteValid ? t('timePicker.invalid') : !date ? t('timePicker.skipped') : '';
  const valid = part === 'hour' ? hourValid : minuteValid;
  const fontFamily = theme.terminal ? Platform.select({ ios: 'Menlo', default: 'monospace' }) : theme.fontBold;
  const onAccent = themeName === 'Pink' || themeName === 'Light' ? '#FFFFFF' : theme.black;
  const square = theme.terminal && styles.square;
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom, left, right } = useSafeAreaInsets();
  const availableWidth = width - left - right - 24;
  const availableHeight = height - top - bottom - 16;
  const landscape = !keyboard && width > height && availableWidth >= 520;
  const panelWidth = Math.min(availableWidth, landscape ? 652 : 344);
  // Leave room for title, digital fields and actions without resizing the dial during a drag.
  const controlsHeight = (landscape ? 136 : 244) + 46 * Math.max(0, fontScale - 1);
  const dialSize = Math.min(288, panelWidth - (landscape ? 300 : 34), Math.max(216, availableHeight - controlsHeight));

  function select(field: TimePart, number: number) {
    const digits = String(number).padStart(field === 'minute' || use24 ? 2 : 1, '0');
    setDraft(current => ({ ...current, [field]: digits }));
  }

  function fieldControl(field: TimePart) {
    const hour = field === 'hour';
    const selected = field === part;
    const invalid = hour ? !hourValid : !minuteValid;
    const name = t(hour ? 'timePicker.hour' : 'timePicker.minute');
    const digits = draft[field].replace(/\d/g, digit => formatNumber(Number(digit)));
    const highlight = selected && !keyboard && !invalid;
    const box = [styles.field, square, {
      backgroundColor: highlight ? theme.green : theme.surfaceRaised,
      borderColor: invalid ? theme.danger : selected || theme.terminal ? theme.green : theme.surfaceRaised,
    }];
    const textStyle = [styles.digits, {
      fontFamily, fontSize: Math.min(46, (panelWidth - 126) * 0.28), color: highlight ? onAccent : theme.white,
    }];
    return (
      <View style={styles.column}>
        {keyboard ? (
          <TextInput ref={hour ? undefined : minuteInput} autoFocus={selected}
            accessibilityLabel={name} keyboardType="number-pad" selectTextOnFocus maxLength={2}
            selectionColor={theme.green} value={digits} maxFontSizeMultiplier={1.1}
            onFocus={() => setPart(field)}
            onChangeText={text => {
              const next = normalizeDigits(text).replace(/\D/g, '');
              setDraft(current => ({ ...current, [field]: next }));
              if (hour && next.length === 2) minuteInput.current?.focus();
            }}
            style={[box, textStyle]} />
        ) : (
          <Pressable accessibilityRole="adjustable" accessibilityLabel={name} accessibilityLiveRegion="polite"
            accessibilityState={{ selected }} accessibilityValue={{ text: invalid ? error : digits }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => {
              setPart(field);
              if (actionName === 'increment' || actionName === 'decrement') {
                select(field, adjustPart(field, use24, Number(draft[field]), actionName === 'increment' ? 1 : -1));
              }
            }}
            onPress={() => setPart(field)} style={box}>
            <Text style={textStyle} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
              {digits ? formatNumber(Number(draft[field]), { minimumIntegerDigits: hour && !use24 ? 1 : 2 }) : '–'}
            </Text>
          </Pressable>
        )}
        {keyboard && <Text style={[styles.caption, { color: invalid ? theme.danger : theme.muted, fontFamily }]}>{name}</Text>}
      </View>
    );
  }

  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onCancel}
      supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.frame, {
          paddingTop: top + 8, paddingBottom: bottom + 8, paddingLeft: left + 12, paddingRight: right + 12,
        }]}>
          <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onCancel} />
          <View accessibilityViewIsModal onAccessibilityEscape={onCancel} style={[styles.panel, square, {
            width: panelWidth, direction, backgroundColor: theme.surface, borderColor: theme.border,
          }]}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={styles.content}
              contentContainerStyle={styles.inner} scrollEnabled={keyboard || !!error || availableHeight < dialSize + controlsHeight}>
              <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
                style={[styles.title, { color: theme.white, fontFamily, writingDirection: direction }]}>
                {label}
              </Text>
              <View style={[styles.body, landscape && styles.landscape]}>
                <View style={styles.display}>
                  <View style={styles.time}>
                    {fieldControl('hour')}
                    <Text accessible={false} style={[styles.colon, { color: theme.white, fontFamily }]} allowFontScaling={false}>:</Text>
                    {fieldControl('minute')}
                    {!use24 && (
                      <View style={[styles.periods, square, { borderColor: theme.green }]}>
                        {[false, true].map(pm => {
                          const active = draft.pm === pm;
                          return (
                            <Pressable key={String(pm)} accessibilityRole="button" accessibilityState={{ selected: active }}
                              style={[styles.period, { backgroundColor: active ? theme.green : theme.surface }]}
                              onPress={() => setDraft(current => ({ ...current, pm }))}>
                              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonText, {
                                fontFamily, color: active ? onAccent : theme.green,
                              }]}>{t(pm ? 'timePicker.pm' : 'timePicker.am')}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                  {!!error && <Text accessibilityLiveRegion="polite"
                    style={[styles.caption, { color: theme.danger, fontFamily, writingDirection: direction }]}>{error}</Text>}
                </View>
                {!keyboard && (
                  <ClockDial size={dialSize} part={part} use24={use24} fontFamily={fontFamily} onAccent={onAccent}
                    reducedMotion={reducedMotion} value={valid ? Number(draft[part]) : undefined}
                    onPick={number => select(part, number)} onFinish={() => setPart('minute')} />
                )}
              </View>
            </ScrollView>
            <View style={styles.footer}>
              <Pressable accessibilityRole="button" accessibilityLabel={t(keyboard ? 'timePicker.clock' : 'timePicker.keyboard')}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}
                onPress={() => {
                  if (keyboard) Keyboard.dismiss();
                  setKeyboard(!keyboard);
                }}>
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" accessible={false}>
                  <Path stroke={theme.green} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d={keyboard
                    ? 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2'
                    : 'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8'} />
                </Svg>
              </Pressable>
              <View style={styles.spacer} />
              <Pressable accessibilityRole="button" onPress={onCancel}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                <Text style={[styles.buttonText, { fontFamily, color: theme.green }]}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={!date} accessibilityState={{ disabled: !date }}
                onPress={() => date && onSelect(date)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                <Text style={[styles.buttonText, { fontFamily, color: date ? theme.green : theme.muted }]}>{t('timePicker.ok')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#0008' },
  frame: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  panel: { maxHeight: '100%', borderWidth: 1, borderRadius: 26, paddingBottom: 8 },
  content: { flexGrow: 0 },
  inner: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },
  title: { fontSize: 17, fontWeight: '700', marginStart: 6, marginBottom: 16, textAlign: 'left' },
  body: { gap: 20, alignItems: 'center' },
  landscape: { flexDirection: 'row', justifyContent: 'space-between' },
  display: { width: '100%', maxWidth: 296, flexShrink: 1 },
  time: { flexDirection: 'row', direction: 'ltr', justifyContent: 'center' },
  column: { flex: 1, maxWidth: 112 },
  field: { height: 90, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  digits: { padding: 0, textAlign: 'center', fontWeight: '600', writingDirection: 'ltr',
    fontVariant: ['tabular-nums'], includeFontPadding: false },
  colon: { fontSize: 44, lineHeight: 84, width: 26, textAlign: 'center', fontWeight: '600' },
  periods: { width: 56, height: 90, borderWidth: 1, borderRadius: 12, overflow: 'hidden', marginLeft: 10 },
  period: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  caption: { textAlign: 'center', fontSize: 14, marginTop: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 },
  action: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  spacer: { flex: 1 },
  square: { borderRadius: 0 },
  pressed: { opacity: 0.55 },
});
