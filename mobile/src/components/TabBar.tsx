import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import { AppText } from './ui';
import { useTheme } from '../theme';

export default function TabBar<T extends string>({
  items,
  selected,
  onSelect,
  swipeEnabled = false,
}: {
  items: readonly T[];
  selected: T;
  onSelect: (item: T) => void;
  swipeEnabled?: boolean;
}) {
  const { theme } = useTheme();
  const selectedIndex = items.indexOf(selected);
  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      swipeEnabled && Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) < 45 || items.length < 2) return;
      const nextIndex = Math.max(0, Math.min(items.length - 1, selectedIndex + (gesture.dx < 0 ? 1 : -1)));
      if (nextIndex !== selectedIndex) onSelect(items[nextIndex]);
    },
  }), [items, onSelect, selectedIndex, swipeEnabled]);
  return (
    <View
      style={[styles.tabs, { borderBottomColor: theme.border }]}
      accessibilityRole="tablist"
      {...(swipeEnabled ? panResponder.panHandlers : {})}
    >
      {items.map(item => (
        <Pressable
          key={item}
          accessibilityRole="tab"
          accessibilityState={{ selected: selected === item }}
          onPress={() => onSelect(item)}
          style={[styles.tab, selected === item && { borderBottomColor: theme.green }]}
        >
          <AppText bold accent={selected === item}>{item.toUpperCase()}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
});
