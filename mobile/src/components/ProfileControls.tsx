import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLocale } from '../locale';
import { useTheme } from '../theme';
import { AppText } from './ui';

const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  close: 'M5 5l14 14M5 19 19 5',
  edit: 'M14 5l5 5M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1z',
  delete: 'M3 6h18M9 6V3h6v3m-10 0 1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7',
  check: 'M4 12l5 5L20 6',
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
};

export function ProfileIcon({ name, color, size = 22 }: {
  name: keyof typeof paths;
  color: string;
  size?: number;
}) {
  const { direction } = useLocale();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}
      style={name === 'back' && direction === 'rtl' ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d={paths[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ProfileAction({ name, label, onPress, disabled }: {
  name: 'close' | 'back' | 'edit' | 'delete';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const color = name === 'delete' ? theme.danger : name === 'edit' ? theme.green : theme.white;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.action, (pressed || disabled) && { opacity: 0.55 }]}>
      <ProfileIcon name={name} color={color} />
    </Pressable>
  );
}

export function ProfileAvatar({ uri, initial, size = 64, pinColor }: {
  uri?: string | null;
  initial: string;
  size?: number;
  pinColor?: string;
}) {
  const { theme } = useTheme();
  const frame = {
    width: size, height: size, borderRadius: theme.terminal ? 0 : size / 2,
    borderWidth: theme.terminal ? 1 : 0, borderColor: theme.green,
  };
  if (uri) return <Image source={{ uri }} style={frame} />;
  if (pinColor) return (
    <View style={[frame, styles.center, { backgroundColor: pinColor + '1B', borderColor: pinColor }]}>
      <ProfileIcon name="pin" color={pinColor} size={size / 2} />
    </View>
  );
  return (
    <View style={[frame, styles.center, { backgroundColor: theme.green + '1B' }]}>
      <AppText accent bold style={{ fontSize: size * 0.42, lineHeight: size * 0.6 }}>
        {Array.from(initial.trim())[0]?.toLocaleUpperCase() ?? '?'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  action: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
});
