import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputInstance,
  TextLayoutEvent,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { EntitySuggestion, getEntitySuggestions } from '../database';
import { TextHighlight } from '../domain';
import { useTheme } from '../theme';
import { applyHighlight, removeHighlight, updateHighlightsForTextChange } from '../textHighlights';
import HighlightedText from './HighlightedText';
import { AppText, FloatingFieldFrame } from './ui';

type Props = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  loadSuggestions?: (
    marker: '#' | '@' | '&',
    query: string,
  ) => Promise<EntitySuggestion[]>;
  multiline?: boolean;
  floatingLabel?: boolean;
  showMarkerDock?: boolean;
  onMarkerDockReady?: (dock: ReactNode | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  highlights?: TextHighlight[];
  onHighlightsChange?: (highlights: TextHighlight[]) => void;
  highlightPalette?: string[];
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

function findCaretLine(
  lines: TextLayoutEvent['nativeEvent']['lines'],
  value: string,
  cursor: number,
) {
  let searchFrom = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const start = line.text ? value.indexOf(line.text, searchFrom) : searchFrom;
    const safeStart = start < 0 ? searchFrom : start;
    const end = safeStart + line.text.length;
    if (cursor <= end || index === lines.length - 1) {
      return { line, prefix: value.slice(safeStart, Math.max(safeStart, Math.min(cursor, end))) };
    }
    searchFrom = end;
    while (value[searchFrom] === '\n' || value[searchFrom] === '\r') searchFrom += 1;
  }
  return lines[0] ? { line: lines[0], prefix: '' } : null;
}

export default function EntityInput({
  label,
  value,
  onChangeText,
  loadSuggestions = getEntitySuggestions,
  multiline = false,
  floatingLabel = false,
  showMarkerDock = true,
  onMarkerDockReady,
  onFocus,
  onBlur,
  highlights = [],
  onHighlightsChange,
  highlightPalette = [],
}: Props) {
  const { theme } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState({ start: value.length, end: value.length });
  const [pendingHighlightSelection, setPendingHighlightSelection] = useState<{ start: number; end: number } | null>(null);
  const [showHighlightPalette, setShowHighlightPalette] = useState(false);
  const previousValue = useRef(value);
  const [loadedSuggestions, setLoadedSuggestions] = useState<{
    key: string;
    items: EntitySuggestion[];
  }>({ key: '', items: [] });
  const [inputFrameHeight, setInputFrameHeight] = useState(0);
  const [inputFrameWidth, setInputFrameWidth] = useState(0);
  const [inputScrollY, setInputScrollY] = useState(0);
  const [inputScrollX, setInputScrollX] = useState(0);
  const [suggestionBoxHeight, setSuggestionBoxHeight] = useState(0);
  const [textLines, setTextLines] = useState<TextLayoutEvent['nativeEvent']['lines']>([]);
  const [caretPrefixWidth, setCaretPrefixWidth] = useState(0);
  const tokenAtCursor = selection.start === selection.end
    ? findTokenAtCursor(value, selection.end)
    : null;
  const marker = tokenAtCursor?.marker;
  const suggestionQuery = tokenAtCursor?.query ?? '';
  const suggestionKey = marker ? `${marker}${suggestionQuery}` : '';
  const suggestions =
    loadedSuggestions.key === suggestionKey ? loadedSuggestions.items : [];
  const caret = multiline ? findCaretLine(textLines, value, selection.end) : null;
  const suggestionsHeight = suggestionBoxHeight || suggestions.length * 39;
  const caretY = caret ? 10 + caret.line.y + caret.line.height - inputScrollY : 0;
  const caretPrefix = multiline ? caret?.prefix ?? '' : value.slice(0, selection.end);
  const suggestionsWidth = Math.min(inputFrameWidth, 260);
  const caretX = (multiline ? 12 : floatingLabel ? 26 : 38) + caretPrefixWidth - inputScrollX;
  const suggestionsLeft = Math.max(
    0,
    Math.min(caretX - 24, inputFrameWidth - suggestionsWidth),
  );
  const suggestionsTop = multiline
    ? Math.max(0, Math.min(caretY, inputFrameHeight - suggestionsHeight))
    : inputFrameHeight + 6;
  const selectionStart = Math.min(selection.start, selection.end);
  const selectionEnd = Math.max(selection.start, selection.end);
  const hasTextSelection = multiline && selectionEnd > selectionStart;
  const activeHighlightSelection = showHighlightPalette && pendingHighlightSelection
    ? pendingHighlightSelection
    : { start: selectionStart, end: selectionEnd };
  const selectionHasHighlight = highlights.some(highlight =>
    highlight.start < activeHighlightSelection.end && highlight.end > activeHighlightSelection.start,
  );

  useEffect(() => {
    previousValue.current = value;
  }, [value]);

  const changeText = useCallback((nextValue: string) => {
    if (onHighlightsChange) {
      onHighlightsChange(updateHighlightsForTextChange(previousValue.current, nextValue, highlights));
    }
    previousValue.current = nextValue;
    onChangeText(nextValue);
  }, [highlights, onChangeText, onHighlightsChange]);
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
    changeText(nextValue);
  };

  const insertMarker = useCallback((inserted: '#' | '@' | '&') => {
    const start = Math.min(selection.start, selection.end);
    const end = Math.max(selection.start, selection.end);
    const nextValue = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    const nextPosition = start + inserted.length;
    setSelection({ start: nextPosition, end: nextPosition });
    changeText(nextValue);
    inputRef.current?.focus();
  }, [changeText, selection, value]);
  const insertMarkerRef = useRef(insertMarker);
  useEffect(() => {
    insertMarkerRef.current = insertMarker;
  }, [insertMarker]);
  const handleMarkerPress = useCallback((inserted: '#' | '@' | '&') => {
    insertMarkerRef.current(inserted);
  }, []);

  const openHighlightPalette = () => {
    setPendingHighlightSelection({ start: selectionStart, end: selectionEnd });
    setShowHighlightPalette(true);
  };

  const applySelectedHighlight = (color: string) => {
    if (!pendingHighlightSelection || !onHighlightsChange) return;
    onHighlightsChange(applyHighlight(
      highlights,
      pendingHighlightSelection.start,
      pendingHighlightSelection.end,
      color,
      value.length,
    ));
    setShowHighlightPalette(false);
    inputRef.current?.focus();
  };

  const removeSelectedHighlight = () => {
    if (!pendingHighlightSelection || !onHighlightsChange) return;
    onHighlightsChange(removeHighlight(
      highlights,
      pendingHighlightSelection.start,
      pendingHighlightSelection.end,
      value.length,
    ));
    setShowHighlightPalette(false);
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!multiline || !onMarkerDockReady) return;
    onMarkerDockReady(<EntityMarkerDock onSelect={handleMarkerPress} />);
    return () => onMarkerDockReady(null);
  }, [handleMarkerPress, multiline, onMarkerDockReady]);

  return (
    <View style={styles.container}>
      {!floatingLabel && label ? <AppText muted style={styles.label}>{label}</AppText> : null}
      <FloatingFieldFrame
        label={floatingLabel ? label : undefined}
        floatLabel={Boolean(floatingLabel && label)}
        focused={focused}
        outlined={floatingLabel}
        labelOffset={38}
      >
        <View
          onLayout={event => {
            setInputFrameHeight(event.nativeEvent.layout.height);
            setInputFrameWidth(event.nativeEvent.layout.width);
          }}
          style={[
            styles.inputFrame,
            floatingLabel && styles.floatingSearchFrame,
            multiline && {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            multiline && styles.multilineFrame,
          ]}
        >
        {multiline && highlights.length > 0 ? (
          <HighlightedText
            accessible={false}
            pointerEvents="none"
            text={value || ' '}
            highlights={highlights}
            style={[
              styles.highlightMirror,
              { fontFamily: theme.font, color: theme.white },
              { transform: [{ translateX: -inputScrollX }, { translateY: -inputScrollY }] },
            ]}
          />
        ) : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={floatingLabel ? label : undefined}
          value={value}
          onChangeText={changeText}
          selection={selection}
          onSelectionChange={event => {
            setSelection(event.nativeEvent.selection);
            setShowHighlightPalette(false);
          }}
          onScroll={event => {
            setInputScrollY(event.nativeEvent.contentOffset.y);
            setInputScrollX(event.nativeEvent.contentOffset.x);
          }}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          multiline={multiline}
          placeholder="#tags, @mentions and &places"
          placeholderTextColor={theme.muted}
          selectionColor={theme.green}
          autoCapitalize="sentences"
          style={[
            styles.input,
            {
              color: multiline && highlights.length > 0 ? 'transparent' : theme.white,
              backgroundColor: multiline ? 'transparent' : theme.surface,
              borderColor: multiline ? 'transparent' : theme.border,
              fontFamily: theme.font,
            },
            !multiline && styles.searchInput,
            floatingLabel && styles.floatingSearchInput,
            multiline && styles.multiline,
          ]}
        />
        {multiline ? (
          <Text
            accessible={false}
            pointerEvents="none"
            onTextLayout={event => setTextLines(event.nativeEvent.lines)}
            style={[styles.caretMirror, { fontFamily: theme.font }]}
          >
            {value || ' '}
          </Text>
        ) : null}
        <Text
          accessible={false}
          pointerEvents="none"
          numberOfLines={1}
          onLayout={event => setCaretPrefixWidth(event.nativeEvent.layout.width)}
          style={[styles.caretWidthMirror, { fontFamily: theme.font }]}
        >
          {caretPrefix || ' '}
        </Text>
        {multiline && showMarkerDock ? (
          <EntityMarkerDock onSelect={insertMarker} />
        ) : null}
        {!multiline ? (
          <View pointerEvents="none" style={[styles.searchIcon, floatingLabel && styles.floatingSearchIcon]}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Circle cx={10.8} cy={10.8} r={6.3} stroke={theme.muted} strokeWidth={2} />
              <Path d="m15.5 15.5 5 5" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </View>
        ) : null}
        {suggestions.length > 0 && (
          <View
            style={[
              styles.suggestions,
              {
                top: suggestionsTop,
                left: suggestionsLeft,
                width: suggestionsWidth,
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
            onLayout={event => setSuggestionBoxHeight(event.nativeEvent.layout.height)}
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
      </FloatingFieldFrame>
      {(hasTextSelection || (showHighlightPalette && pendingHighlightSelection)) && onHighlightsChange ? (
        <View style={[styles.highlightActions, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          {!showHighlightPalette ? (
            <Pressable
              accessibilityRole="button"
              onPress={openHighlightPalette}
              style={styles.highlightAction}
            >
              <AppText bold accent>HIGHLIGHT</AppText>
            </Pressable>
          ) : (
            <>
              {highlightPalette.map(color => (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`Apply highlight color ${color}`}
                  onPress={() => applySelectedHighlight(color)}
                  style={[styles.highlightSwatch, { backgroundColor: color, borderColor: theme.border }]}
                />
              ))}
              {selectionHasHighlight ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={removeSelectedHighlight}
                  style={styles.highlightAction}
                >
                  <AppText bold style={{ color: theme.danger }}>REMOVE</AppText>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close highlight colors"
                onPress={() => setShowHighlightPalette(false)}
                style={styles.highlightAction}
              >
                <AppText muted>DONE</AppText>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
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
  highlightMirror: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 280,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  floatingSearchFrame: { flex: 1, minWidth: 0 },
  multilineFrame: { borderWidth: 1, borderRadius: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    fontSize: 14,
    lineHeight: 20,
  },
  searchInput: { paddingLeft: 38 },
  searchIcon: { position: 'absolute', left: 12, top: 14 },
  floatingSearchIcon: { left: 0, top: 18 },
  floatingSearchInput: {
    minHeight: 52,
    borderWidth: 0,
    borderRadius: 0,
    paddingLeft: 26,
    paddingVertical: 0,
    backgroundColor: 'transparent',
  },
  multiline: {
    minHeight: 280,
    textAlignVertical: 'top',
    borderWidth: 0,
  },
  caretMirror: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    fontSize: 14,
    lineHeight: 20,
    opacity: 0,
  },
  caretWidthMirror: {
    position: 'absolute',
    left: -10000,
    top: 0,
    fontSize: 14,
    lineHeight: 20,
    opacity: 0,
  },
  markerDock: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    padding: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  highlightActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  highlightAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 8 },
  highlightSwatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1 },
  markerButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
  },
  markerSymbol: { fontSize: 18, lineHeight: 22 },
  markerLabel: { fontSize: 9, letterSpacing: 0.5 },
  suggestions: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    elevation: 10,
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
  },
  suggestion: { padding: 10, borderBottomWidth: 1 },
});
