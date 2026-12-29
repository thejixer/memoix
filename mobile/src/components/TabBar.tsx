import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from '../motion';
import { AppText } from './ui';
import { useLocale } from '../locale';
import { useTheme } from '../theme';

export default function TabBar<T extends string>({
  items,
  labels,
  selected,
  onSelect,
  swipeEnabled = false,
  segmented = false,
  animated = false,
}: {
  items: readonly T[];
  labels: Record<T, string>;
  selected: T;
  onSelect: (item: T) => void;
  swipeEnabled?: boolean;
  segmented?: boolean;
  animated?: boolean;
}) {
  const { theme } = useTheme();
  const { direction } = useLocale();
  const selectedIndex = items.indexOf(selected);
  const reducedMotion = useReducedMotion();
  const [indicator] = useState(() => new Animated.Value(selectedIndex));
  useEffect(() => {
    if (!animated || reducedMotion) {
      indicator.setValue(selectedIndex);
      return;
    }
    const animation = Animated.timing(indicator, {
      toValue: selectedIndex, duration: 180, useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animated, indicator, reducedMotion, selectedIndex]);
  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      swipeEnabled && Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) < 45 || items.length < 2) return;
      const nextIndex = Math.max(0, Math.min(items.length - 1, selectedIndex + ((direction === 'rtl' ? gesture.dx > 0 : gesture.dx < 0) ? 1 : -1)));
      if (nextIndex !== selectedIndex) onSelect(items[nextIndex]);
    },
  }), [direction, items, onSelect, selectedIndex, swipeEnabled]);
  return (
    <View
      style={segmented ? [styles.segments, { backgroundColor: theme.surface },
        theme.terminal && { borderWidth: 1, borderRadius: 0, borderColor: theme.border }]
        : [styles.tabs, { borderBottomColor: theme.border }]}
      accessibilityRole="tablist"
      {...(swipeEnabled ? panResponder.panHandlers : {})}
    >
      {segmented && (
        <View pointerEvents="none" style={styles.track}>
          {animated ? <Animated.View style={{
            height: '100%', width: `${100 / items.length}%`,
            start: indicator.interpolate({ inputRange: [0, items.length - 1], outputRange: ['0%', `${100 * (items.length - 1) / items.length}%`] }),
            position: 'absolute', backgroundColor: theme.green + '20', borderRadius: theme.terminal ? 0 : 11,
          }} /> : <View style={{ height: '100%', width: `${100 / items.length}%`, start: `${selectedIndex * 100 / items.length}%`,
            backgroundColor: theme.green + '20', borderRadius: theme.terminal ? 0 : 11 }} />}
        </View>
      )}
      {items.map(item => (
        <Pressable
          key={item}
          accessibilityRole="tab"
          accessibilityState={{ selected: selected === item }}
          onPress={() => onSelect(item)}
          style={segmented ? styles.segment : [styles.tab, selected === item && { borderBottomColor: theme.green }]}
        >
          <AppText bold={!segmented || selected === item} muted={segmented && selected !== item} accent={selected === item}>{labels[item]}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', borderRadius: 14, padding: 3 },
  track: { position: 'absolute', top: 3, bottom: 3, start: 3, end: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, paddingVertical: 6 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
});
