import DateTimePicker from '@react-native-community/datetimepicker';
import { textDirection, useLocale } from '../locale';
import { ReactNode, RefObject, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  ScrollViewInstance,
  View,
  ViewStyle,
} from 'react-native';
import LocalizedDatePicker from './LocalizedDatePicker';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export function Page({
  children,
  scroll = true,
  style,
  onScroll,
  footer,
  header,
  keyboardAware = false,
  scrollRef,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  footer?: ReactNode;
  header?: ReactNode;
  keyboardAware?: boolean;
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const { theme } = useTheme();
  const { direction } = useLocale();
  const insets = useSafeAreaInsets();
  const safeAreaPadding = {
    paddingTop: header ? 12 : 16 + insets.top,
    paddingBottom: footer ? 0 : 16 + insets.bottom,
  };
  const content = scroll ? (
    <ScrollView
      ref={scrollRef}
      style={styles.fill}
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={200}
      contentContainerStyle={[styles.pageContent, style, safeAreaPadding]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.pageContent, styles.fill, style, safeAreaPadding]}>{children}</View>
  );
  const page = (
    <View style={[styles.page, { backgroundColor: theme.background, direction }]}>
      {header ? <View style={{ paddingTop: insets.top }}>{header}</View> : null}
      {content}
      {footer}
    </View>
  );
  return keyboardAware ? (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {page}
    </KeyboardAvoidingView>
  ) : page;
}

export function AppText({
  children,
  style,
  bold = false,
  muted = false,
  accent = false,
  numberOfLines,
  contentDirection,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  bold?: boolean;
  muted?: boolean;
  accent?: boolean;
  numberOfLines?: number;
  contentDirection?: 'ltr' | 'rtl';
}) {
  const { theme } = useTheme();
  const { direction } = useLocale();
  const writingDirection = contentDirection ?? direction;
  return (
    <Text
      style={[
        styles.text,
        {
          color: accent ? theme.green : muted ? theme.muted : theme.white,
          fontFamily: theme.font,
          direction: writingDirection,
          writingDirection,
          textAlign: 'left',
          ...(bold ? { fontWeight: '700' as const } : {}),
        },
        style,
        writingDirection === 'rtl' && { letterSpacing: 0 },
      ]}
      numberOfLines={numberOfLines}
    >
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return <AppText bold accent style={[styles.sectionTitle, { borderBottomColor: theme.border }]}>{children}</AppText>;
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.terminal && styles.terminalCard, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.pressed,
        {
          borderColor: danger ? theme.danger : secondary ? theme.border : theme.green,
          backgroundColor: secondary || danger ? theme.surface : theme.surfaceRaised,
        },
        theme.terminal && styles.terminalButton,
        style,
      ]}
    >
      <AppText
        bold
        accent={!secondary && !danger}
        style={danger ? { color: theme.danger } : secondary ? { color: theme.greenSoft } : undefined}
      >
        {title}
      </AppText>
    </Pressable>
  );
}

export function TextField({
  label,
  multiline = false,
  style,
  ...props
}: TextInputProps & { label: string; multiline?: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={styles.field}>
      {label ? <AppText muted style={styles.fieldLabel}>{label}</AppText> : null}
      <TextInput
        placeholderTextColor={theme.muted}
        selectionColor={theme.green}
        style={[
          styles.input,
          theme.terminal && styles.terminalSquare,
          inputThemeStyle(theme),
          multiline && styles.multiline,
          style,
        ]}
        multiline={multiline}
        {...props}
      />
    </View>
  );
}

export type FloatingTextFieldProps = Omit<TextInputProps, 'multiline'> & {
  label?: string;
  icon?: ReactNode;
  error?: string;
  multiline?: boolean;
};

export function FloatingTextField({
  label,
  placeholder,
  icon,
  error,
  multiline = false,
  style,
  value,
  defaultValue,
  onChangeText,
  onFocus,
  onBlur,
  ...props
}: FloatingTextFieldProps) {
  const { theme } = useTheme();
  const { direction } = useLocale();
  const [focused, setFocused] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? '');
  const fieldValue = value ?? uncontrolledValue;
  const hasValue = fieldValue.length > 0;
  const writingDirection = textDirection(fieldValue, direction);
  const shouldFloatLabel = Boolean(
    label && (placeholder || focused || hasValue),
  );

  return (
    <FloatingFieldFrame
      label={label}
      floatLabel={shouldFloatLabel}
      focused={focused}
      error={error}
      multiline={multiline}
      icon={icon}
      allowTerminalGlow={Platform.OS !== 'android'}
    >
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? label ?? placeholder}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        selectionColor={theme.green}
        multiline={multiline}
        onChangeText={nextValue => {
          if (value === undefined) setUncontrolledValue(nextValue);
          onChangeText?.(nextValue);
        }}
        onFocus={event => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.floatingInput,
          theme.terminal && styles.terminalSquare,
          multiline && styles.floatingInputMultiline,
          { color: theme.white, fontFamily: theme.font, direction: writingDirection, writingDirection, textAlign: 'left' },
          style,
        ]}
      />
    </FloatingFieldFrame>
  );
}

export function FloatingFieldFrame({
  children,
  label,
  floatLabel = false,
  focused = false,
  error,
  multiline = false,
  icon,
  compact = false,
  outlined = true,
  allowTerminalGlow = true,
  labelOffset,
}: {
  children: ReactNode;
  label?: string;
  floatLabel?: boolean;
  focused?: boolean;
  error?: string;
  multiline?: boolean;
  icon?: ReactNode;
  compact?: boolean;
  outlined?: boolean;
  allowTerminalGlow?: boolean;
  labelOffset?: number;
}) {
  const { theme } = useTheme();
  const hasError = Boolean(error);
  const [labelProgress] = useState(
    () => new Animated.Value(floatLabel ? 1 : 0),
  );
  const borderColor = hasError
    ? theme.danger
    : focused
      ? theme.green
      : theme.border;
  const labelColor = hasError
    ? theme.danger
    : focused
      ? theme.green
      : theme.muted;

  useEffect(() => {
    const animation = Animated.timing(labelProgress, {
      toValue: floatLabel ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [floatLabel, labelProgress]);

  return (
    <View style={styles.floatingField}>
      <View
        style={[
          styles.floatingOutline,
          !outlined && styles.floatingOutlinePlain,
          compact && styles.compactFloatingOutline,
          multiline && styles.floatingOutlineMultiline,
          outlined && { backgroundColor: theme.surface, borderColor },
          outlined && focused && !hasError && styles.floatingOutlineFocused,
          theme.terminal && outlined && styles.terminalSquare,
          theme.terminal && outlined && allowTerminalGlow && focused && !hasError && styles.terminalGlow,
        ]}
      >
        {icon ? (
          <View
            pointerEvents="none"
            style={[
              styles.floatingIcon,
              multiline && styles.floatingIconMultiline,
            ]}
          >
            {icon}
          </View>
        ) : null}
        {children}
      </View>
      {label ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.floatingLabel,
            {
              start: icon ? 39 : (labelOffset ?? 12),
              backgroundColor: theme.surface,
            },
            {
              opacity: labelProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.94, 1],
              }),
              transform: [
                {
                  translateY: labelProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [17, -7],
                  }),
                },
              ],
            },
          ]}
        >
          <AppText bold={focused || hasError} style={{ color: labelColor }}>
            {label}
          </AppText>
        </Animated.View>
      ) : null}
      {error ? (
        <AppText style={[styles.floatingError, { color: theme.danger }]}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function KPICard({
  label,
  value,
  style,
  valueStyle,
}: {
  label: string;
  value: ReactNode;
  style?: StyleProp<ViewStyle>;
  valueStyle?: StyleProp<TextStyle>;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.kpiCard,
        { backgroundColor: theme.surface, borderColor: theme.border },
        theme.terminal && styles.terminalSquare,
        style,
      ]}
    >
      <View style={[styles.kpiLabel, { backgroundColor: theme.surface }]}>
        <AppText muted>{label}</AppText>
      </View>
      <AppText bold accent style={[styles.kpiValue, valueStyle]}>
        {value}
      </AppText>
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  onOpen,
  mode = 'date',
  weekStartsOn = 0,
}: {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  onOpen?: () => void;
  mode?: 'date' | 'time';
  weekStartsOn?: number;
}) {
  const { formatDate, t } = useLocale();
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const display = mode === 'time'
    ? formatDate(value, { hour: '2-digit', minute: '2-digit' })
    : formatDate(value, { year: 'numeric', month: 'short', day: 'numeric' });
  const selectValue = (date: Date) => {
    setOpen(false);
    onChange(date);
  };

  return (
    <View style={styles.entryDate}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.labelValue', { label, value: display })}
        accessibilityState={{ expanded: open }}
        style={styles.entryDateButton}
        onPress={() => {
          onOpen?.();
          setOpen(true);
        }}
      >
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
          <Path d={mode === 'time'
            ? 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2'
            : 'M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z'}
            stroke={theme.green} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <AppText muted={!open} accent={open} style={styles.entryDateText}>{display}</AppText>
      </Pressable>
      {open && (mode === 'time' ? (
        <DateTimePicker
          value={value}
          mode="time"
          display="default"
          onDismiss={() => setOpen(false)}
          onValueChange={(_event, date) => selectValue(date)}
        />
      ) : (
        <LocalizedDatePicker
          label={label}
          value={value}
          weekStartsOn={weekStartsOn}
          onCancel={() => setOpen(false)}
          onSelect={selectValue}
        />
      ))}
    </View>
  );
}

export function OptionalDateField({
  label,
  value,
  onChange,
  weekStartsOn = 0,
}: {
  label: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  weekStartsOn?: number;
}) {
  const { t, formatDate } = useLocale();
  const [open, setOpen] = useState(false);
  const selected = value ?? new Date();
  const display = value ? formatDate(value) : t('common.unspecified');

  return (
    <View style={styles.field}>
      <View style={styles.optionalDateRow}>
        <View style={styles.optionalDatePicker}>
          <FloatingFieldFrame label={label} floatLabel focused={open} compact>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.labelValue', { label, value: display })}
              accessibilityState={{ expanded: open }}
              onPress={() => setOpen(true)}
              style={styles.datePickerButton}
            >
              <AppText muted={!value}>
                {display}
              </AppText>
            </Pressable>
          </FloatingFieldFrame>
        </View>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.clearDate')}
            onPress={() => onChange(null)}
            style={styles.clearDate}
          >
            <AppText accent>{t('common.clear')}</AppText>
          </Pressable>
        ) : null}
      </View>
      {open && (
        <LocalizedDatePicker
          label={label}
          value={selected}
          weekStartsOn={weekStartsOn}
          onCancel={() => setOpen(false)}
          onSelect={date => { setOpen(false); onChange(date); }}
        />
      )}
    </View>
  );
}

export function DateFilterField({
  label,
  value,
  onChange,
  compact = false,
  clearInside = false,
  showYear = false,
  small = false,
  weekStartsOn = 0,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
  clearInside?: boolean;
  showYear?: boolean;
  small?: boolean;
  weekStartsOn?: number;
}) {
  const { theme } = useTheme();
  const { t, formatDate } = useLocale();
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : new Date();

  const onPickerChange = (date: Date) => {
    setOpen(false);
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    onChange(`${year}-${month}-${day}`);
  };

  return (
    <View style={[styles.field, compact && styles.compactDateField, small && styles.smallCompactDateField]}>
      <View style={[styles.dateFilterRow, compact && styles.compactDateRow]}>
        <View style={[compact && clearInside && styles.compactDateButtonWrap]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.dateField', { label })}
            style={[
              styles.input,
              inputThemeStyle(theme),
              compact && styles.compactDateInput,
              small && styles.smallCompactDateInput,
              compact && clearInside && styles.compactDateInputWithClear,
            ]}
            onPress={() => setOpen(true)}
            onLongPress={() => value && onChange('')}
          >
            {compact ? (
              <View style={styles.compactDateContent}>
                <Svg width={small ? 14 : 16} height={small ? 14 : 16} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"
                    stroke={theme.green}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
                <View style={styles.compactDateLabels}>
                  <AppText muted numberOfLines={1} style={[styles.compactDateLabel, small && styles.smallCompactDateLabel]}>
                    {label}
                  </AppText>
                  <AppText numberOfLines={1} style={[styles.compactDateText, small && styles.smallCompactDateText]}>
                    {value
                      ? formatDate(selected, {
                          month: 'numeric',
                          day: 'numeric',
                          ...(showYear ? { year: 'numeric' as const } : {}),
                        })
                      : '—'}
                  </AppText>
                </View>
              </View>
            ) : (
              <AppText numberOfLines={1}>{t('common.labelValue', { label, value: value ? formatDate(selected) : t('common.notAvailable') })}</AppText>
            )}
          </Pressable>
          {compact && clearInside && value ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.clearField', { label })}
              onPress={() => onChange('')}
              style={styles.compactDateClearInside}
              hitSlop={2}
            >
              <AppText accent style={styles.compactDateClearIcon}>×</AppText>
            </Pressable>
          ) : null}
        </View>
        {!(compact && clearInside) && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.clearField', { label })}
            onPress={() => onChange('')}
            style={compact ? styles.clearDateCompact : styles.clearDate}
          >
            <AppText accent style={compact && styles.compactDateText}>×</AppText>
          </Pressable>
        ) : null}
      </View>
      {open && (
        <LocalizedDatePicker
          label={label}
          value={selected}
          weekStartsOn={weekStartsOn}
          onCancel={() => setOpen(false)}
          onSelect={onPickerChange}
        />
      )}
    </View>
  );
}


export function Chip({
  title,
  onPress,
  selected = false,
}: {
  title: string;
  onPress?: () => void;
  selected?: boolean;
}) {
  const { theme } = useTheme();
  const content = (
    <AppText accent={selected} style={styles.chipText}>{title}</AppText>
  );
  if (!onPress) {
    return <View style={[styles.chip, { borderColor: theme.border, backgroundColor: theme.surface }, theme.terminal && styles.terminalChip]}>{content}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected ? theme.green : theme.border,
          backgroundColor: selected ? theme.surfaceRaised : theme.surface,
        },
        theme.terminal && styles.terminalChip,
      ]}
    >
      {content}
    </Pressable>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  const { t, direction } = useLocale();
  return <Button title={direction === 'rtl' ? t('common.back') + ' ›' : '‹ ' + t('common.back')} secondary onPress={onPress} style={styles.backButton} />;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: { padding: 16, gap: 14 },
  fill: { flex: 1 },
  text: { fontSize: 13, lineHeight: 20 },
  sectionTitle: {
    fontSize: 15,
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    gap: 8,
  },
  terminalCard: {
    borderRadius: 0,
    shadowColor: '#33FF33',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 1,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  terminalButton: {
    borderRadius: 0,
    shadowColor: '#33FF33',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 1,
  },
  terminalOutline: { borderRadius: 0 },
  terminalGlow: {
    shadowColor: '#33FF33',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 2,
  },
  terminalChip: { borderRadius: 0 },
  terminalSquare: { borderRadius: 0 },
  buttonDisabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  field: { gap: 6, flex: 1 },
  dateFilterRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  optionalDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  optionalDatePicker: { flex: 1, minWidth: 0 },
  datePickerButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearDate: { paddingHorizontal: 4, paddingVertical: 8 },
  clearDateCompact: { paddingHorizontal: 4, paddingVertical: 4 },
  compactDateField: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  compactDateRow: { flex: 1, minWidth: 0 },
  compactDateButtonWrap: { flex: 1, minWidth: 0, position: 'relative' },
  compactDateInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 6,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactDateInputWithClear: { paddingEnd: 34 },
  compactDateClearInside: {
    position: 'absolute',
    top: 0,
    end: 0,
    width: 34,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactDateClearIcon: { fontSize: 20, lineHeight: 24 },
  smallCompactDateField: { gap: 0 },
  smallCompactDateInput: { minHeight: 38, paddingHorizontal: 4, paddingVertical: 4 },
  compactDateContent: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
  compactDateLabels: { flex: 1, minWidth: 0 },
  compactDateLabel: { fontSize: 8, lineHeight: 10 },
  compactDateText: { fontSize: 10, lineHeight: 13 },
  smallCompactDateLabel: { fontSize: 7, lineHeight: 9 },
  smallCompactDateText: { fontSize: 9, lineHeight: 12 },
  fieldLabel: { fontSize: 11 },
  floatingField: { gap: 5, overflow: 'visible' },
  floatingOutline: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  floatingOutlinePlain: {
    minHeight: 0,
    borderWidth: 0,
    borderRadius: 0,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  compactFloatingOutline: { minHeight: 50 },
  floatingOutlineFocused: { borderWidth: 2 },
  floatingOutlineMultiline: { minHeight: 112, alignItems: 'stretch' },
  floatingIcon: {
    width: 20,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: 8,
  },
  floatingIconMultiline: { minHeight: 0, justifyContent: 'flex-start', paddingTop: 13 },
  floatingInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingHorizontal: 0,
    paddingVertical: 0,
    fontSize: 14,
    lineHeight: 20,
  },
  floatingInputMultiline: {
    minHeight: 108,
    paddingVertical: 13,
    textAlignVertical: 'top',
  },
  floatingLabel: {
    position: 'absolute',
    top: 0,
    zIndex: 1,
    paddingHorizontal: 4,
  },
  floatingError: { fontSize: 11, lineHeight: 16, paddingHorizontal: 12 },
  kpiCard: {
    position: 'relative',
    width: '48%',
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    marginVertical: 2,
    justifyContent: 'center',
  },
  kpiLabel: {
    position: 'absolute',
    top: -8,
    start: 10,
    zIndex: 1,
    paddingHorizontal: 4,
  },
  kpiValue: { fontSize: 16 },
  entryDate: { maxWidth: '100%' },
  entryDateButton: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 7 },
  entryDateText: { flexShrink: 1, fontSize: 14 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  multiline: { minHeight: 150, textAlignVertical: 'top' },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: { fontSize: 11 },
  backButton: { alignSelf: 'flex-start', paddingHorizontal: 10, minHeight: 38 },
});

function inputThemeStyle(theme: ReturnType<typeof useTheme>['theme']) {
  return {
    borderColor: theme.border,
    backgroundColor: theme.surface,
    color: theme.white,
    fontFamily: theme.font,
  };
}
