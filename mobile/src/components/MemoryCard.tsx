import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Memory } from '../domain';
import { textDirection, timestampOptions, useLocale } from '../locale';
import { useTheme } from '../theme';
import HighlightedText from './HighlightedText';
import { AppText, Card } from './ui';

export default function MemoryCard({ memory }: { memory: Memory }) {
  const { direction, formatDate, formatNumber } = useLocale();
  const contentDirection = textDirection(memory.content, direction);
  const { theme, highlightsEnabled } = useTheme();
  const hasEntities =
    memory.tags.length > 0 || memory.people.length > 0 || memory.places.length > 0;

  return (
    <Card style={styles.memoryCard}>
      {memory.type === 'expense' ? (
        <>
          <Svg
            accessibilityElementsHidden
            importantForAccessibility="no"
            pointerEvents="none"
            style={[styles.expenseRibbon, direction === 'rtl' && { transform: [{ scaleX: -1 }] }]}
            width={26}
            height={26}
            viewBox="0 0 26 26"
          >
            <Defs>
              <LinearGradient id={`expenseRibbonGradient${memory.id}`} x1="0" y1="1" x2="1" y2="0">
                <Stop offset="0" stopColor={theme.greenSoft} stopOpacity="0.9" />
                <Stop offset="0.55" stopColor={theme.green} stopOpacity="0.75" />
                <Stop offset="1" stopColor={theme.green} />
              </LinearGradient>
            </Defs>
            <Path
              d="M0 18 L18 0 H23 L0 23 Z"
              fill={`url(#expenseRibbonGradient${memory.id})`}
            />
          </Svg>
          <AppText contentDirection={contentDirection} style={{ color: theme.terminal ? theme.green : theme.white }}>
            <AppText bold style={{ color: theme.green }}>
              {memory.amount === null ? '' : formatNumber(memory.amount)}
            </AppText>
            {' - '}
            <HighlightedText text={memory.content} highlights={highlightsEnabled ? memory.highlights : []} />
          </AppText>
        </>
      ) : (
        <AppText contentDirection={contentDirection} style={{ color: theme.terminal ? theme.green : theme.white }}>
          <HighlightedText text={memory.content} highlights={highlightsEnabled ? memory.highlights : []} />
        </AppText>
      )}

      {/* Showing the tags & mentions at the bottom of the note component */}
      {hasEntities && (
        <View style={styles.entityRow}>
          {memory.people.map(person => (
            <View
              key={person}
              style={[styles.entityBadge, theme.terminal && styles.terminalEntityBadge, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
            >
              <AppText muted style={styles.entityBadgeText}>
                @{person}
              </AppText>
            </View>
          ))}
          {memory.tags.map(tag => (
            <View
              key={tag}
              style={[styles.entityBadge, theme.terminal && styles.terminalEntityBadge, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
            >
              <AppText muted style={styles.entityBadgeText}>
                #{tag}
              </AppText>
            </View>
          ))}
          {memory.places.map(place => (
            <View
              key={place}
              style={[styles.entityBadge, theme.terminal && styles.terminalEntityBadge, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}
            >
              <AppText muted style={styles.entityBadgeText}>
                &{place}
              </AppText>
            </View>
          ))}
        </View>
      )}

      <AppText muted style={styles.date}>{formatDate(new Date(memory.occurredAt), timestampOptions)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  terminalEntityBadge: { borderRadius: 0 },
  memoryCard: { gap: 10, position: 'relative', overflow: 'hidden' },
  expenseRibbon: { position: 'absolute', top: 0, start: 0 },
  date: { fontSize: 10 },
  entityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  entityBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 0.8,
  },
  entityBadgeText: {
    fontSize: 10,
    letterSpacing: 0.2,
  },
});
