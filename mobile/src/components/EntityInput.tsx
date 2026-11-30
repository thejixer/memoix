import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, TextInputInstance, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { EntitySuggestion, getEntitySuggestions } from '../database';
import { useTheme } from '../theme';
import { AppText } from './ui';

type Props = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  loadSuggestions?: (
    marker: '#' | '@' | '&',
    query: string,
  ) => Promise<EntitySuggestion[]>;
  multiline?: boolean;
  showMarkerDock?: boolean;
  onMarkerDockReady?: (dock: ReactNode | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
};

function findTokenAtCursor(value: string, cursor: number) {
  const safeCursor = Math.max(0, Math.min(cursor, value.length));
  const prefix = value.slice(0, safeCursor);
  const markerMatch = prefix.match(/([#@&])([\p{L}\p{N}_]*)$/u);
  if (!markerMatch || markerMatch.index == null) return null;

  const marker = markerMatch[1] as '#' | '@' | '&';
  const start = markerMatch.index;
  const queryStart = start + marker.length;
  const afterCursor = value.slice(safeCursor).match(/^[\p{L}\p{N}_]*/u)?.[0] ?? '';
  const end = safeCursor + afterCursor.length;

  return {
    marker,
    query: value.slice(queryStart, end),
    start,
    end,
  };
}

export default function EntityInput({
  label,
  value,
  onChangeText,
  loadSuggestions = getEntitySuggestions,
  multiline = false,
  showMarkerDock = true,
  onMarkerDockReady,
  onFocus,
  onBlur,
}: Props) {
  const { theme } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [selection, setSelection] = useState({ start: value.length, end: value.length });
  const [loadedSuggestions, setLoadedSuggestions] = useState<{
    key: string;
    items: EntitySuggestion[];
  }>({ key: '', items: [] });
  const tokenAtCursor = selection.start === selection.end
    ? findTokenAtCursor(value, selection.end)
    : null;
  const marker = tokenAtCursor?.marker;
  const suggestionQuery = tokenAtCursor?.query ?? '';
  const suggestionKey = marker ? `${marker}${suggestionQuery}` : '';
  const suggestions =
    loadedSuggestions.key === suggestionKey ? loadedSuggestions.items : [];
  useEffect(() => {
    if (!marker || !suggestionQuery) return;
    let active = true;
    const timer = setTimeout(() => {
      loadSuggestions(marker, suggestionQuery)
        .then(items => {
          if (active) {
            setLoadedSuggestions({ key: suggestionKey, items });
          }
        })
        .catch(error => {
          if (!active) return;
          setLoadedSuggestions({ key: suggestionKey, items: [] });
          Alert.alert(
            'Could not load suggestions',
            error instanceof Error ? error.message : String(error),
          );
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadSuggestions, marker, suggestionKey, suggestionQuery]);

  const select = (suggestedToken: string) => {
    if (!tokenAtCursor) return;
    const before = value.slice(0, tokenAtCursor.start);
    const after = value.slice(tokenAtCursor.end);
    const addTrailingSpace = after.length === 0;
    const nextValue = `${before}${suggestedToken}${addTrailingSpace ? ' ' : ''}${after}`;
    const nextPosition = before.length + suggestedToken.length + Number(addTrailingSpace);
    setSelection({ start: nextPosition, end: nextPosition });
    onChangeText(nextValue);
  };

  const insertMarker = useCallback((inserted: '#' | '@' | '&') => {
    const start = Math.min(selection.start, selection.end);
    const end = Math.max(selection.start, selection.end);
    const nextValue = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    const nextPosition = start + inserted.length;
    setSelection({ start: nextPosition, end: nextPosition });
    onChangeText(nextValue);
    inputRef.current?.focus();
  }, [onChangeText, selection, value]);
  const insertMarkerRef = useRef(insertMarker);
  useEffect(() => {
    insertMarkerRef.current = insertMarker;
  }, [insertMarker]);
  const handleMarkerPress = useCallback((inserted: '#' | '@' | '&') => {
    insertMarkerRef.current(inserted);
  }, []);

  useEffect(() => {
    if (!multiline || !onMarkerDockReady) return;
    onMarkerDockReady(<EntityMarkerDock onSelect={handleMarkerPress} />);
    return () => onMarkerDockReady(null);
  }, [handleMarkerPress, multiline, onMarkerDockReady]);

  return (
    <View style={styles.container}>
      {label ? <AppText muted style={styles.label}>{label}</AppText> : null}
      <View
        style={[
          styles.inputFrame,
          multiline && {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
          multiline && styles.multilineFrame,
        ]}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          selection={selection}
          onSelectionChange={event => setSelection(event.nativeEvent.selection)}
          onFocus={onFocus}
          onBlur={onBlur}
          multiline={multiline}
          placeholder="#tags, @mentions and &places"
          placeholderTextColor={theme.muted}
          selectionColor={theme.green}
          autoCapitalize="sentences"
          style={[
            styles.input,
            {
              color: theme.white,
              backgroundColor: multiline ? 'transparent' : theme.surface,
              borderColor: multiline ? 'transparent' : theme.border,
              fontFamily: theme.font,
            },
            !multiline && styles.searchInput,
            multiline && styles.multiline,
          ]}
        />
        {multiline && showMarkerDock ? (
          <EntityMarkerDock onSelect={insertMarker} />
        ) : null}
        {!multiline ? (
          <View pointerEvents="none" style={styles.searchIcon}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Circle cx={10.8} cy={10.8} r={6.3} stroke={theme.muted} strokeWidth={2} />
              <Path d="m15.5 15.5 5 5" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </View>
        ) : null}
      </View>
      {suggestions.length > 0 && (
        <View
          style={[
            styles.suggestions,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {suggestions.map(item => (
            <Pressable
              key={item.token}
              onPress={() => select(item.token)}
              style={[styles.suggestion, { borderBottomColor: theme.border }]}
            >
              <AppText accent>{item.label}</AppText>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function EntityMarkerDock({
  onSelect,
}: {
  onSelect: (marker: '#' | '@' | '&') => void;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.markerDock, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
      {([
        { marker: '#', label: 'TAG', accessibilityLabel: 'Insert tag marker' },
        { marker: '@', label: 'PERSON', accessibilityLabel: 'Insert person marker' },
        { marker: '&', label: 'PLACE', accessibilityLabel: 'Insert place marker' },
      ] as const).map(item => (
        <Pressable
          key={item.marker}
          accessibilityRole="button"
          accessibilityLabel={item.accessibilityLabel}
          onPress={() => onSelect(item.marker)}
          style={({ pressed }) => [
            styles.markerButton,
            {
              backgroundColor: pressed ? theme.surface : theme.surfaceRaised,
              borderColor: theme.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <AppText bold accent style={styles.markerSymbol}>{item.marker}</AppText>
          <AppText muted style={styles.markerLabel}>{item.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: 11 },
  inputFrame: { position: 'relative' },
  multilineFrame: { borderWidth: 1, borderRadius: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
  },
  searchInput: { paddingLeft: 38 },
  searchIcon: { position: 'absolute', left: 12, top: 14 },
  multiline: {
    minHeight: 280,
    textAlignVertical: 'top',
    borderWidth: 0,
  },
  markerDock: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    padding: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  markerButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
  },
  markerSymbol: { fontSize: 18, lineHeight: 22 },
  markerLabel: { fontSize: 9, letterSpacing: 0.5 },
  suggestions: {
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  suggestion: { padding: 10, borderBottomWidth: 1 },
});
