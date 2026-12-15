import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { MemorySortOrder } from '../database';
import { useLocale } from '../locale';
import { useTheme } from '../theme';

export default function MemorySortToggle({
  order,
  onToggle,
}: {
  order: MemorySortOrder;
  onToggle: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useLocale();
  const newestFirst = order === 'newest';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(newestFirst ? 'memory.newestFirst' : 'memory.oldestFirst')}
      onPress={onToggle}
      hitSlop={8}
      style={styles.button}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d="M7 4v16m0 0-4-4m4 4 4-4"
          stroke={newestFirst ? theme.green : theme.muted}
          strokeWidth={newestFirst ? 2.6 : 1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M17 20V4m0 0-4 4m4-4 4 4"
          stroke={newestFirst ? theme.muted : theme.green}
          strokeWidth={newestFirst ? 1.6 : 2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 32, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
});
