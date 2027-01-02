import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import {
  Animated, GestureResponderEvent, Platform, StyleSheet, Text, useAnimatedValue, View,
} from 'react-native';
import { useLocale } from '../locale';
import { useTheme } from '../theme';
import { dialValue, innerRadius, outerRadius, TimePart } from '../timePicker';

type Props = {
  size: number;
  part: TimePart;
  use24: boolean;
  value?: number;
  reducedMotion: boolean;
  fontFamily?: string;
  onAccent: string;
  onPick: (value: number) => void;
  onFinish: () => void;
};

function tick() {
  const feedback = Platform.OS === 'android'
    ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick)
    : Haptics.selectionAsync();
  void feedback.catch(() => {}); // Feedback is optional on unsupported devices.
}

export default function ClockDial({
  size, part, use24, value, reducedMotion, fontFamily, onAccent, onPick, onFinish,
}: Props) {
  const { theme } = useTheme();
  const { formatNumber } = useLocale();
  const center = size / 2;
  const minutes = part === 'minute';
  const double = !minutes && use24;
  const inside = double && value !== undefined && (value === 0 || value > 12);
  const length = center * (inside ? innerRadius : outerRadius);
  const angle = ((value ?? 0) * (minutes ? 6 : 30)) % 360;
  const rotation = useAnimatedValue(angle);
  const target = useRef(angle);
  const opacity = useAnimatedValue(1);
  const lastPick = useRef<number | undefined>(undefined);
  const dragging = useRef(false);
  const intermediate = minutes && value !== undefined && value % 5 !== 0;
  const knob = size * (intermediate ? 0.078 : inside ? 0.119 : 0.144);

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.3);
    const fade = Animated.timing(opacity, { toValue: 1, duration: 155, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [part, opacity, reducedMotion]);

  useEffect(() => {
    // Take the short way around the dial, including across midnight.
    target.current = angle + 360 * Math.round((target.current - angle) / 360);
    if (reducedMotion || dragging.current) {
      rotation.setValue(target.current);
      return;
    }
    const move = Animated.timing(rotation, { toValue: target.current, duration: 145, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [angle, reducedMotion, rotation]);

  function resetGesture() {
    dragging.current = false;
    lastPick.current = undefined;
  }

  function pick({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) {
    const next = dialValue(part, use24, locationX / center - 1, locationY / center - 1);
    if (next === undefined || next === lastPick.current) return;
    lastPick.current = next;
    if (next !== value) tick();
    onPick(next);
  }

  return (
    <View style={{ width: size, height: size, direction: 'ltr' }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      onStartShouldSetResponder={({ nativeEvent }) =>
        Math.hypot(nativeEvent.locationX - center, nativeEvent.locationY - center) <= center} onResponderTerminationRequest={() => false}
      onResponderGrant={pick}
      onResponderMove={event => {
        dragging.current = true;
        pick(event);
      }}
      onResponderRelease={() => {
        if (lastPick.current !== undefined) onFinish();
        resetGesture();
      }}
      onResponderTerminate={resetGesture}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
        backgroundColor: theme.surfaceRaised, borderRadius: center, opacity,
      }]}>
        {value !== undefined && (
          <Animated.View style={[StyleSheet.absoluteFill, {
            transform: [{ rotate: rotation.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }],
          }]}>
            <View style={[styles.arm, { height: length, backgroundColor: theme.green }]} />
            <View style={[styles.knob, {
              backgroundColor: theme.green, width: knob, height: knob,
              left: center - knob / 2, top: center - length - knob / 2,
            }]}>
              {intermediate && <View style={[styles.dot, { backgroundColor: onAccent }]} />}
            </View>
          </Animated.View>
        )}
        <View style={[styles.pivot, { backgroundColor: theme.green }]} />
        {Array.from({ length: double ? 24 : 12 }, (_, index) => {
          const inner = index >= 12;
          const number = minutes ? index * 5 : index === 12 ? 0 : index || 12;
          const radius = center * (inner ? innerRadius : outerRadius);
          const radians = index * Math.PI / 6;
          const labelSize = size * (inner ? 0.12 : 0.15);
          const selected = number === value;
          return (
            <View key={index} style={[styles.label, {
              width: labelSize, height: labelSize,
              left: center + Math.sin(radians) * radius - labelSize / 2,
              top: center - Math.cos(radians) * radius - labelSize / 2,
            }]}>
              <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.15}
                style={{
                  fontFamily, fontSize: size * (inner ? 0.052 : 0.065),
                  color: selected ? onAccent : inner ? theme.muted : theme.white,
                  fontWeight: selected ? '700' : '500', includeFontPadding: false,
                }}>
                {formatNumber(number, { minimumIntegerDigits: minutes || number === 0 ? 2 : 1 })}
              </Text>
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  arm: { position: 'absolute', bottom: '50%', left: '50%', width: 2, marginLeft: -1 },
  knob: { position: 'absolute', borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  pivot: { position: 'absolute', top: '50%', left: '50%', width: 8, height: 8, margin: -4, borderRadius: 4 },
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
