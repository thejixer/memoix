import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Entities, Memory } from '../domain';
import { placeColor } from '../entityColors';
import { textDirection, useLocale } from '../locale';
import { animateExpansion } from '../motion';
import { visibleBadges } from '../profile';
import { useTheme } from '../theme';
import HighlightedText from './HighlightedText';
import { AppText } from './ui';

type Props = {
  memory: Memory;
  excluded: Entities;
  onEdit: (memory: Memory) => void;
  onProfile: (token: string) => void;
  reducedMotion: boolean;
};

export default memo(function MemoryCard({ memory, excluded, onEdit, onProfile, reducedMotion }: Props) {
  const { direction, formatDate, formatNumber, t } = useLocale();
  const { theme, themeName, highlightsEnabled } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [previewHeight, setPreviewHeight] = useState<number>();
  const contentDirection = textDirection(memory.content, direction);
  const badges = visibleBadges(memory, excluded);
  const date = new Date(memory.occurredAt);
  const terminal = theme.terminal && { borderWidth: 1, borderRadius: 0, borderColor: theme.border };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface }, terminal]}>
      <Pressable accessibilityRole="button" accessibilityHint={t('memory.edit')}
        onPress={() => onEdit(memory)}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
        <View style={styles.timestamp}>
          <AppText muted style={styles.date}>
            {formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' })}
          </AppText>
          <AppText muted style={styles.date}>
            {formatDate(date, { hour: '2-digit', minute: '2-digit' })}
          </AppText>
        </View>
        {memory.type === 'expense' && memory.amount !== null && (
          <AppText accent bold style={styles.amount}>{formatNumber(memory.amount)}</AppText>
        )}
        {/* Measure untruncated text so both platforms can detect the seventh line. */}
        <View style={{ overflow: 'hidden', height: expanded ? undefined : previewHeight }}>
          <HighlightedText
            text={memory.content}
            highlights={highlightsEnabled ? memory.highlights : []}
            onTextLayout={({ nativeEvent }) => setPreviewHeight(nativeEvent.lines[6]?.y)}
            style={[styles.text, {
              fontFamily: theme.font, color: theme.terminal ? theme.green : theme.white,
              direction: contentDirection, writingDirection: contentDirection, textAlign: 'left',
            }]}
          />
        </View>
      </Pressable>
      {previewHeight !== undefined && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          onPress={() => {
            animateExpansion(reducedMotion);
            setExpanded(value => !value);
          }}
          style={({ pressed }) => [styles.expand, pressed && styles.pressed]}>
          <AppText accent bold>{t(expanded ? 'memory.showLess' : 'memory.showMore')}</AppText>
        </Pressable>
      )}
      {badges.length > 0 && (
        <View style={styles.badges}>
          {badges.map(token => {
            const color = token.startsWith('&') ? placeColor(themeName, token.slice(1)) : undefined;
            return (
              <Pressable key={token} accessibilityRole="button" hitSlop={3} onPress={() => onProfile(token)}
                style={({ pressed }) => [styles.badge, terminal, {
                  backgroundColor: color ? color + '1A' : theme.surfaceRaised,
                  borderColor: color ?? theme.border,
                }, pressed && styles.pressed]}>
                <AppText contentDirection={textDirection(token, direction)}
                  style={[styles.badgeText, color && { color }]}>{token}</AppText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: 16 },
  body: { padding: 15, gap: 7 },
  timestamp: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8 },
  date: { fontSize: 12, lineHeight: 18 },
  amount: { fontSize: 21, lineHeight: 26, marginBottom: -3 },
  text: { fontSize: 15, lineHeight: 23, flexShrink: 0 },
  pressed: { opacity: 0.62 },
  expand: { alignSelf: 'flex-start', paddingHorizontal: 15, paddingVertical: 9, marginTop: -10, marginBottom: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingHorizontal: 15, paddingBottom: 14, marginTop: -3 },
  badge: { maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, justifyContent: 'center' },
  badgeText: { fontSize: 12, lineHeight: 19 },
});
