import type { Ref } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputInstance, TextInputProps, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { textDirection, useLocale } from '../locale';
import { useTheme } from '../theme';

type Props = Pick<TextInputProps,
  'accessibilityLabel' | 'autoFocus' | 'onBlur' | 'onFocus' | 'onSelectionChange' | 'onSubmitEditing' | 'selection'
> & {
  ref?: Ref<TextInputInstance>;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  onClear?: () => void;
  clearLabel?: string;
};

export default function SearchInput({
  ref, value, placeholder, accessibilityLabel, onClear, clearLabel, ...props
}: Props) {
  const { theme } = useTheme();
  const { direction, t } = useLocale();
  const writingDirection = textDirection(value, direction);
  return (
    <View>
      <TextInput
        {...props}
        ref={ref}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        selectionColor={theme.green}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          {
            backgroundColor: theme.surface,
            color: theme.terminal ? theme.green : theme.white,
            fontFamily: theme.font,
            direction,
            writingDirection,
            textAlign: direction === writingDirection ? 'left' : 'right',
          },
          theme.terminal && { borderWidth: 1, borderRadius: 0, borderColor: theme.border },
          onClear && styles.withClear,
        ]}
      />
      <View pointerEvents="none" style={styles.icon}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Circle cx={10.8} cy={10.8} r={6.3} stroke={theme.muted} strokeWidth={2} />
          <Path d="m15.5 15.5 5 5" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      {onClear && (
        <Pressable accessibilityRole="button" accessibilityLabel={clearLabel ?? t('common.clearSearch')}
          onPress={onClear} style={styles.clear}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path d="M6 6l12 12M6 18 18 6" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 46,
    borderRadius: 15,
    paddingStart: 38,
    paddingEnd: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
  },
  withClear: { paddingEnd: 44 },
  icon: { position: 'absolute', start: 12, top: 0, bottom: 0, justifyContent: 'center' },
  clear: { position: 'absolute', end: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' },
});
