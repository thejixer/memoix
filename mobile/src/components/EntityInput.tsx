import { errorMessage, textDirection, useLocale } from '../locale';
import { RefObject, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Alert,
  Platform,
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
import { applyHighlight, normalizeHighlights, removeHighlight, updateHighlightsForTextChange } from '../textHighlights';
import HighlightedText from './HighlightedText';
import { AppText, FloatingFieldFrame } from './ui';

type Props = {
  label?: string;
  placeholder?: string;
  editor?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  loadSuggestions?: (
    marker: '#' | '@' | '&',
    query: string,
  ) => Promise<EntitySuggestion[]>;
  multiline?: boolean;
  floatingLabel?: boolean;
  autoFocus?: boolean;
  showMarkerDock?: boolean;
  markerControlsRef?: RefObject<EntityMarkerControls | null>;
  onFocus?: () => void;
  onBlur?: () => void;
  onInputPress?: () => void;
  highlights?: TextHighlight[];
  onHighlightsChange?: (highlights: TextHighlight[]) => void;
  highlightPalette?: string[];
};

export type EntityMarkerControls = { insertMarker: (marker: '#' | '@' | '&') => void };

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
  placeholder,
  editor = false,
  value,
  onChangeText,
  loadSuggestions = getEntitySuggestions,
  multiline = false,
  floatingLabel = false,
  autoFocus = false,
  showMarkerDock = true,
  markerControlsRef,
  onFocus,
  onBlur,
  onInputPress,
  highlights = [],
  onHighlightsChange,
  highlightPalette = [],
}: Props) {
  const { direction, t } = useLocale();
  const contentDirection = textDirection(value, direction);
  const inputDirection = multiline ? contentDirection : direction;
  const bidiStyle = {
    direction: inputDirection,
    writingDirection: contentDirection,
    textAlign: inputDirection === contentDirection ? 'left' as const : 'right' as const,
  };
  const { theme, highlightsEnabled } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState({ start: value.length, end: value.length });
  const [pendingHighlightSelection, setPendingHighlightSelection] = useState<{ start: number; end: number } | null>(null);
  const [showHighlightPalette, setShowHighlightPalette] = useState(false);
  const [dismissedAndroidSelection, setDismissedAndroidSelection] = useState<string | null>(null);
  const [selectionPrefixWidth, setSelectionPrefixWidth] = useState(0);
  const lastUsedHighlightColor = useRef(highlightPalette[0]);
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
  const textStartInset = multiline ? 12 : floatingLabel ? 26 : 38;
  const textEndInset = 12;
  const getTextX = (prefixWidth: number) => {
    const beforeText = contentDirection === direction ? textStartInset : textEndInset;
    return (contentDirection === 'rtl' ? inputFrameWidth - beforeText - prefixWidth : beforeText + prefixWidth) - inputScrollX;
  };
  const getMenuStart = (physicalLeft: number, width: number, margin: number) => {
    const left = Math.max(margin, Math.min(physicalLeft, inputFrameWidth - width - margin));
    return direction === 'rtl' ? inputFrameWidth - width - left : left;
  };
  const suggestionsStart = getMenuStart(getTextX(caretPrefixWidth) - 24, suggestionsWidth, 0);
  const suggestionsTop = multiline
    ? Math.max(0, Math.min(caretY, inputFrameHeight - suggestionsHeight))
    : inputFrameHeight + 6;
  const selectionStart = Math.min(selection.start, selection.end);
  const selectionEnd = Math.max(selection.start, selection.end);
  const hasTextSelection = multiline && selectionEnd > selectionStart;
  const selectionAnchor = multiline ? findCaretLine(textLines, value, selectionStart) : null;
  const selectionAnchorY = selectionAnchor ? 10 + selectionAnchor.line.y - inputScrollY : 0;
  const selectionPrefix = selectionAnchor?.prefix ?? '';
  const androidSelectionKey = `${selectionStart}:${selectionEnd}`;
  const showAndroidHighlightMenu = Platform.OS === 'android' && hasTextSelection &&
    highlightsEnabled && Boolean(onHighlightsChange) && dismissedAndroidSelection !== androidSelectionKey;
  const highlightMenuWidth = Math.max(0, Math.min(inputFrameWidth - 8, 280));
  const highlightMenuStart = getMenuStart(getTextX(selectionPrefixWidth) - 100, highlightMenuWidth, 4);
  const highlightMenuTop = Math.max(
    4,
    Math.min(selectionAnchorY > 82 ? selectionAnchorY - 78 : selectionAnchorY + 22, inputFrameHeight - 78),
  );
  const activeHighlightSelection = showHighlightPalette && pendingHighlightSelection
    ? pendingHighlightSelection
    : { start: selectionStart, end: selectionEnd };
  const selectionHasHighlight = highlights.some(highlight =>
    highlight.start < activeHighlightSelection.end && highlight.end > activeHighlightSelection.start,
  );

  useEffect(() => {
    if (highlightPalette.length > 0 && !highlightPalette.includes(lastUsedHighlightColor.current ?? '')) {
      lastUsedHighlightColor.current = highlightPalette[0];
    }
  }, [highlightPalette]);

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
            t('editor.suggestionsFailed'),
            errorMessage(error, t),
          );
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadSuggestions, marker, suggestionKey, suggestionQuery, t]);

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
  useImperativeHandle(markerControlsRef, () => ({ insertMarker }), [insertMarker]);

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

  return (
    <View style={styles.container}>
      {!floatingLabel && label ? <AppText muted style={styles.label}>{label}</AppText> : null}
      <FloatingFieldFrame
        label={floatingLabel ? label : undefined}
        floatLabel={Boolean(floatingLabel && label)}
        focused={focused}
        outlined={floatingLabel}
        allowTerminalGlow={Platform.OS !== 'android'}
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
            theme.terminal && styles.terminalSquare,
            multiline && {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
            multiline && styles.multilineFrame,
            editor && !theme.terminal && styles.editorFrame,
            editor && focused && { borderColor: theme.green },
            theme.terminal && styles.terminalSquare,
          ]}
        >
        {Platform.OS !== 'android' && multiline && highlightsEnabled && highlights.length > 0 ? (
          <HighlightedText
            accessible={false}
            pointerEvents="none"
            text={value || ' '}
            highlights={highlights}
            style={[
              styles.highlightMirror,
              bidiStyle,
              { fontFamily: theme.font, color: theme.terminal ? theme.green : theme.white },
              { transform: [{ translateX: -inputScrollX }, { translateY: -inputScrollY }] },
            ]}
          />
        ) : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label ?? t('editor.placeholder')}
          value={value}
          onChangeText={changeText}
          selection={selection}
          onSelectionChange={event => {
            const nextSelection = event.nativeEvent.selection;
            const nextStart = Math.min(nextSelection.start, nextSelection.end);
            const nextEnd = Math.max(nextSelection.start, nextSelection.end);
            if (`${nextStart}:${nextEnd}` !== androidSelectionKey) {
              setDismissedAndroidSelection(null);
            }
            setSelection(nextSelection);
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
          onPressIn={onInputPress}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          multiline={multiline}
          autoFocus={autoFocus}
          placeholder={placeholder ?? t('editor.placeholder')}
          placeholderTextColor={theme.muted}
          selectionColor={theme.green}
          autoCapitalize="sentences"
          style={[
            styles.input,
            theme.terminal && styles.terminalSquare,
            {
              color: multiline && highlightsEnabled && highlights.length > 0 && Platform.OS !== 'android'
                ? 'transparent'
                : theme.terminal ? theme.green : theme.white,
              backgroundColor: multiline ? 'transparent' : theme.surface,
              borderColor: multiline ? 'transparent' : theme.border,
              fontFamily: theme.font,
            },
            !multiline && styles.searchInput,
            floatingLabel && styles.floatingSearchInput,
            multiline && styles.multiline,
            editor && styles.editorInput,
            bidiStyle,
          ]}
        />
        {Platform.OS === 'android' && multiline && highlightsEnabled && highlights.length > 0 ? (
          <HighlightedText
            accessible={false}
            pointerEvents="none"
            backgroundOnly
            text={value || ' '}
            highlights={highlights}
            style={[
              styles.highlightMirror,
              bidiStyle,
              { fontFamily: theme.font, color: '#00000001' },
              { transform: [{ translateX: -inputScrollX }, { translateY: -inputScrollY }] },
            ]}
          />
        ) : null}
        {multiline ? (
          <Text
            accessible={false}
            pointerEvents="none"
            onTextLayout={event => setTextLines(event.nativeEvent.lines)}
            style={[styles.caretMirror, bidiStyle, { fontFamily: theme.font }]}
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
        {Platform.OS === 'android' && multiline && selectionAnchor ? (
          <Text
            accessible={false}
            pointerEvents="none"
            numberOfLines={1}
            onLayout={event => setSelectionPrefixWidth(event.nativeEvent.layout.width)}
            style={[styles.caretWidthMirror, { fontFamily: theme.font }]}
          >
            {selectionPrefix || ' '}
          </Text>
        ) : null}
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
              theme.terminal && styles.terminalSquare,
              {
                top: suggestionsTop,
                start: suggestionsStart,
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
        {showAndroidHighlightMenu && highlightPalette.length > 0 ? (
          <View
            accessibilityRole="menu"
            style={[
              styles.androidHighlightMenu,
              theme.terminal && styles.terminalSquare,
              {
                top: highlightMenuTop,
                start: highlightMenuStart,
                width: highlightMenuWidth,
                backgroundColor: theme.surfaceRaised,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.androidSwatches}>
              {highlightPalette.map(color => (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={t('editor.highlightWithColor', { color })}
                  onPress={() => {
                    lastUsedHighlightColor.current = color;
                    const covered = normalizeHighlights(highlights, value.length)
                      .filter(item => item.end > selectionStart && item.start < selectionEnd);
                    const fullySameColor = covered.length > 0 &&
                      covered[0].start <= selectionStart &&
                      covered[covered.length - 1].end >= selectionEnd &&
                      covered.every((item, index) => item.color === color &&
                        (index === 0 || covered[index - 1].end === item.start));
                    onHighlightsChange?.(fullySameColor
                      ? removeHighlight(highlights, selectionStart, selectionEnd, value.length)
                      : applyHighlight(highlights, selectionStart, selectionEnd, color, value.length));
                    setDismissedAndroidSelection(androidSelectionKey);
                  }}
                  style={styles.androidSwatchHitArea}
                >
                  <View style={[styles.androidSwatch, theme.terminal && styles.terminalSquare, { backgroundColor: color }]} />
                </Pressable>
              ))}
            </View>
            <View style={[styles.androidMenuActions, { borderTopColor: theme.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('editor.copySelection')}
                onPress={async () => {
                  try {
                    const Clipboard = await import('expo-clipboard');
                    await Clipboard.setStringAsync(value.slice(selectionStart, selectionEnd));
                    setDismissedAndroidSelection(androidSelectionKey);
                  } catch (error) {
                    Alert.alert(t('editor.copyFailed'), errorMessage(error, t));
                  }
                }}
                style={styles.androidMenuAction}
              >
                <AppText bold>{t('editor.copy')}</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={selectionHasHighlight ? t('editor.removeSelectionHighlight') : t('editor.highlightSelection')}
                onPress={() => {
                  if (selectionHasHighlight) {
                    onHighlightsChange?.(removeHighlight(highlights, selectionStart, selectionEnd, value.length));
                  } else {
                    const color = lastUsedHighlightColor.current ?? highlightPalette[0];
                    if (color) onHighlightsChange?.(applyHighlight(highlights, selectionStart, selectionEnd, color, value.length));
                  }
                  setDismissedAndroidSelection(androidSelectionKey);
                }}
                style={styles.androidMenuAction}
              >
                <AppText bold accent>{selectionHasHighlight ? t('editor.removeHighlight') : t('editor.highlight')}</AppText>
              </Pressable>
            </View>
          </View>
        ) : null}
        </View>
      </FloatingFieldFrame>
      {Platform.OS !== 'android' && (hasTextSelection || (showHighlightPalette && pendingHighlightSelection)) && highlightsEnabled && onHighlightsChange ? (
        <View style={[styles.highlightActions, theme.terminal && styles.terminalSquare, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          {!showHighlightPalette ? (
            <Pressable
              accessibilityRole="button"
              onPress={openHighlightPalette}
              style={styles.highlightAction}
            >
              <AppText bold accent>{t('editor.highlightHeading')}</AppText>
            </Pressable>
          ) : (
            <>
              {highlightPalette.map(color => (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={t('editor.applyColor', { color })}
                  onPress={() => applySelectedHighlight(color)}
                  style={[styles.highlightSwatch, theme.terminal && styles.terminalSquare, { backgroundColor: color, borderColor: theme.border }]}
                />
              ))}
              {selectionHasHighlight ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={removeSelectedHighlight}
                  style={styles.highlightAction}
                >
                  <AppText bold style={{ color: theme.danger }}>{t('editor.remove')}</AppText>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('editor.closeColors')}
                onPress={() => setShowHighlightPalette(false)}
                style={styles.highlightAction}
              >
                <AppText muted>{t('common.done')}</AppText>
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
  const { t } = useLocale();
  const { theme } = useTheme();
  return (
    <View style={[styles.markerDock, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
      {([
        { marker: '#', label: t('editor.tag'), accessibilityLabel: t('editor.insertTag') },
        { marker: '@', label: t('editor.person'), accessibilityLabel: t('editor.insertPerson') },
        { marker: '&', label: t('editor.place'), accessibilityLabel: t('editor.insertPlace') },
      ] as const).map(item => (
        <Pressable
          key={item.marker}
          accessibilityRole="button"
          accessibilityLabel={item.accessibilityLabel}
          onPress={() => onSelect(item.marker)}
          style={({ pressed }) => [
            styles.markerButton,
            theme.terminal && styles.terminalSquare,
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
  terminalSquare: { borderRadius: 0 },
  container: { gap: 6 },
  label: { fontSize: 11 },
  inputFrame: { position: 'relative' },
  highlightMirror: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 280,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  floatingSearchFrame: { flex: 1, minWidth: 0 },
  multilineFrame: { borderWidth: 1, borderRadius: 6 },
  editorFrame: { borderRadius: 14 },
  editorInput: { minHeight: 180, fontSize: 16, lineHeight: 24, padding: 14 },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    fontSize: 14,
    lineHeight: 20,
  },
  searchInput: { paddingStart: 38 },
  searchIcon: { position: 'absolute', start: 12, top: 14 },
  floatingSearchIcon: { start: 0, top: 18 },
  floatingSearchInput: {
    minHeight: 52,
    borderWidth: 0,
    borderRadius: 0,
    paddingStart: 26,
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
    start: 12,
    end: 12,
    fontSize: 14,
    lineHeight: 20,
    opacity: 0,
  },
  caretWidthMirror: {
    position: 'absolute',
    start: -10000,
    top: 0,
    fontSize: 14,
    lineHeight: 20,
    opacity: 0,
  },
  markerDock: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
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
  androidHighlightMenu: {
    position: 'absolute',
    zIndex: 30,
    elevation: 18,
    paddingHorizontal: 8,
    paddingTop: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  androidSwatches: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  androidSwatchHitArea: { width: 36, height: 34, justifyContent: 'center', alignItems: 'center' },
  androidSwatch: { width: 26, height: 17, borderRadius: 5, borderWidth: 1, borderColor: '#00000030' },
  androidMenuActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 38,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  androidMenuAction: { paddingHorizontal: 9, minHeight: 36, justifyContent: 'center' },
  markerButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
  },
  markerSymbol: { fontSize: 18, lineHeight: 22 },
  markerLabel: { fontSize: 11, letterSpacing: 0 },
  suggestions: {
    position: 'absolute',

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
