import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { MemorySortOrder } from '../database';
import { useLocale } from '../locale';
import { useTheme } from '../theme';
import { AppText } from './ui';

export default function MemoryListHeader({ count, order, onToggle }: {
  count: number;
  order: MemorySortOrder;
  onToggle: () => void;
}) {
  const { t } = useLocale();
  const { theme } = useTheme();
  if (!count) return null;

  return (
    <View style={styles.row}>
      <AppText muted style={styles.count}>
        {t(count === 1 ? 'timeline.single' : 'timeline.count', { count })}
      </AppText>
      {count > 1 && (
        <Pressable accessibilityRole="button" onPress={onToggle}
          accessibilityLabel={t(order === 'newest' ? 'memory.newestFirst' : 'memory.oldestFirst')}
          style={({ pressed }) => [styles.sort, pressed && styles.pressed]}>
          <AppText accent bold>{t(`timeline.${order}`)}</AppText>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path d={order === 'newest' ? 'M12 3v18m-7-7 7 7 7-7' : 'M12 21V3m-7 7 7-7 7 7'}
              stroke={theme.green} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  count: { flexShrink: 1 },
  sort: { minHeight: 40, flexDirection: 'row', gap: 5, alignItems: 'center' },
  pressed: { opacity: 0.6 },
});
