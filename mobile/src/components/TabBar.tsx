import { GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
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
  let touchStart: { x: number; y: number } | null = null;
  const handleTouchStart = (event: GestureResponderEvent) => {
    touchStart = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };
  const handleTouchEnd = (event: GestureResponderEvent) => {
    if (!touchStart) return;
    const dx = event.nativeEvent.pageX - touchStart.x;
    const dy = event.nativeEvent.pageY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    const nextIndex = Math.max(0, Math.min(items.length - 1, selectedIndex + (dx < 0 ? 1 : -1)));
    if (nextIndex !== selectedIndex) onSelect(items[nextIndex]);
  };
  return (
    <View
      style={[styles.tabs, { borderBottomColor: theme.border }]}
      accessibilityRole="tablist"
      onTouchStart={swipeEnabled ? handleTouchStart : undefined}
      onTouchEnd={swipeEnabled ? handleTouchEnd : undefined}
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
