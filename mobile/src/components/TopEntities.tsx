import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { EntityUsage } from '../domain';
import { textDirection, useLocale } from '../locale';
import { useTheme } from '../theme';
import { entityColor } from '../entityColors';
import { AppText } from './ui';

type Props = {
  tags: EntityUsage[];
  mentions: EntityUsage[];
  onSelect: (query: string) => void;
};

export default function TopEntities({ tags, mentions, onSelect }: Props) {
  const { formatNumber, direction } = useLocale();
  const { theme, themeName } = useTheme();

  if (!tags.length && !mentions.length) return null;

  function row(entities: EntityUsage[], prefix: '#' | '@') {
    if (!entities.length) return null;
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled">
        {entities.map((entity, index) => {
          const color = entityColor(themeName, prefix === '#' ? 'tag' : 'person', entity.id ?? index + 1);
          const token = prefix + entity.name;
          return (
            <Pressable key={token} accessibilityRole="button" hitSlop={3} onPress={() => onSelect(token)}
              style={({ pressed }) => [
                styles.chip, { backgroundColor: color + '1A' },
                theme.terminal && { borderRadius: 0, borderWidth: 1, borderColor: color },
                pressed && { opacity: 0.65 },
              ]}>
              <AppText contentDirection={textDirection(token, direction)} style={{ color, fontSize: 12 }}>
                {token}
              </AppText>
              <AppText muted style={styles.count}>{formatNumber(entity.usageCount)}</AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }
  return <View style={styles.section}>{row(tags, '#')}{row(mentions, '@')}</View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  row: { gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17,
  },
  count: { fontSize: 11 },
});
