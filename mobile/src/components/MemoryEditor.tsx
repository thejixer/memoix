import { displayAmount, errorMessage, normalizeAmount, useLocale } from '../locale';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePreventRemove } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import {
  Alert,
  Keyboard,
  Platform,
  PanResponder,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { Memory, MemoryType, TextHighlight } from '../domain';
import { deleteMemory, getHighlightPalette, saveMemory } from '../database';
import { useTheme } from '../theme';
import { DEFAULT_HIGHLIGHT_COLORS, trimHighlights } from '../textHighlights';
import EntityInput, { EntityMarkerControls, EntityMarkerDock } from './EntityInput';
import { AppText, Button, DateField, FloatingTextField, Page } from './ui';

type Props = {
  memory: Memory | null;
  initialContent?: string;
  autoFocus?: boolean;
  onClose: () => void;
};

export default function MemoryEditor({
  memory,
  initialContent,
  autoFocus = false,
  onClose: finishNavigation,
}: Props) {
  const { direction, language, t } = useLocale();
  const { theme, themeName, weekStartsOn } = useTheme();
  const [type, setType] = useState<MemoryType>(memory?.type ?? 'memo');
  const [content, setContent] = useState(memory?.content ?? initialContent ?? '');
  const [highlights, setHighlights] = useState<TextHighlight[]>(memory?.highlights ?? []);
  const [highlightPalette, setHighlightPalette] = useState(DEFAULT_HIGHLIGHT_COLORS);
  const [amount, setAmount] = useState(
    memory?.amount == null ? '' : String(memory.amount),
  );
  const [occurredAt, setOccurredAt] = useState(
    memory ? new Date(memory.occurredAt) : new Date(),
  );
  const [saving, setSaving] = useState(false);
  const modeSwipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) < 45) return;
      setType((direction === 'rtl' ? gesture.dx > 0 : gesture.dx < 0) ? 'expense' : 'memo');
    },
  }), [direction]);
  const [keyboardEditingMemory, setKeyboardEditingMemory] = useState(false);
  const markerControls = useRef<EntityMarkerControls>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const memoryInputOffset = useRef(0);
  const scrollOffset = useRef(0);
  const restoreScrollOffset = useRef(0);
  const memoryInputFocused = useRef(false);
  const memoryKeyboardIsOpen = useRef(false);
  const [initialDraft] = useState(() => JSON.stringify([type, content, highlights, amount, occurredAt.getTime()]));
  const [allowRemoval, setAllowRemoval] = useState(false);
  const dirty = JSON.stringify([type, content, highlights, amount, occurredAt.getTime()]) !== initialDraft ||
    (!memory && Boolean(initialContent?.trim() && content.trim()));
  const disablePrevention = usePreventRemove(dirty && !allowRemoval, ({ repeat }) => {
    const discard = () => {
      setAllowRemoval(true);
      repeat();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(t('memory.discardMessage'))) discard();
      return;
    }
    Alert.alert(t('memory.discardTitle'), t('memory.discardMessage'), [
      { text: t('memory.keepEditing'), style: 'cancel' },
      { text: t('memory.discard'), style: 'destructive', onPress: discard },
    ]);
  });
  const onClose = () => {
    setAllowRemoval(true);
    disablePrevention();
    finishNavigation();
  };

  useEffect(() => {
    let active = true;
    getHighlightPalette()
      .then(palette => {
        if (active) setHighlightPalette(palette);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', event => {
      if (!memoryInputFocused.current) return;
      Keyboard.scheduleLayoutAnimation(event);
      memoryKeyboardIsOpen.current = true;
      setKeyboardEditingMemory(true);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: memoryInputOffset.current, animated: true });
      });
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', event => {
      Keyboard.scheduleLayoutAnimation(event);
      setKeyboardEditingMemory(false);
      if (!memoryKeyboardIsOpen.current) return;
      memoryKeyboardIsOpen.current = false;
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: restoreScrollOffset.current, animated: true });
      });
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleMemoryFocus = () => {
    restoreScrollOffset.current = scrollOffset.current;
    memoryInputFocused.current = true;
    setKeyboardEditingMemory(true);
  };

  const handleMemoryBlur = () => {
    memoryInputFocused.current = false;
    setKeyboardEditingMemory(false);
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!keyboardEditingMemory) {
      scrollOffset.current = event.nativeEvent.contentOffset.y;
    }
  };

  const close = () => {
    if (!saving) finishNavigation();
  };

  const submit = async () => {
    if (!content.trim()) {
      Alert.alert(t('memory.textRequired'), t('memory.writeFirst'));
      return;
    }
    const numericAmount = type === 'expense' ? Number(amount) : null;
    if (
      type === 'expense' &&
      (!/^\d{1,15}(\.\d{1,2})?$/.test(amount) ||
        !Number.isFinite(numericAmount) ||
        numericAmount! < 0)
    ) {
      Alert.alert(t('memory.invalidAmount'), t('memory.amountHint'));
      return;
    }
    setSaving(true);
    try {
      const trimmed = trimHighlights(content, highlights);
      await saveMemory({
        id: memory?.id,
        content: trimmed.text,
        highlights: trimmed.highlights,
        type,
        amount: numericAmount,
        occurredAt: occurredAt.toISOString(),
      });
      onClose();
    } catch (error) {
      Alert.alert(t('memory.saveFailed'), errorMessage(error, t));
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!memory || saving) return;
    Alert.alert(t('memory.deleteConfirm'), t('memory.deletePermanent'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteMemory(memory.id);
            onClose();
          } catch (error) {
            Alert.alert(t('memory.deleteFailed'), errorMessage(error, t));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  const square = theme.terminal && styles.square;
  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        onPress={close}
        style={[styles.closeButton, square]}
      >
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path d="m6 6 12 12M18 6 6 18" stroke={theme.white} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      </Pressable>
      <AppText bold numberOfLines={1} style={styles.title}>
        {memory ? t('memory.editTitle') : t('memory.createTitle')}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: saving }}
        disabled={saving}
        onPress={submit}
        style={({ pressed }) => [styles.saveButton, square, { backgroundColor: theme.green, opacity: pressed || saving ? 0.7 : 1 }]}
      >
        <AppText bold style={{ color: themeName === 'Pink' ? theme.black : theme.background }}>{saving ? t('memory.saving') : t('common.save')}</AppText>
      </Pressable>
    </View>
  );

  return (
    <Page
      style={styles.page}
      keyboardAware
      header={header}
      scrollRef={scrollRef}
      onScroll={handleScroll}
      footer={keyboardEditingMemory ? (
        <View style={[styles.keyboardAccessory, { backgroundColor: theme.surface }]}>
          <EntityMarkerDock onSelect={marker => markerControls.current?.insertMarker(marker)} />
        </View>
      ) : null}
    >
      <View accessibilityRole="tablist" {...modeSwipe.panHandlers}
        style={[styles.modeSwitch, square, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
        {(['memo', 'expense'] as const).map(mode => {
          const selected = type === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setType(mode)}
              style={[styles.mode, square, selected && { backgroundColor: theme.surface, borderColor: theme.green }]}
            >
              <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
                <Path
                  d={mode === 'memo'
                    ? 'M6 3h10l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 8h7M9 15h7'
                    : 'M4 7h15a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3m4 5h-5a2 2 0 0 0 0 4h5'}
                  stroke={selected ? theme.green : theme.muted}
                  strokeWidth={1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <AppText bold accent={selected}>{mode === 'memo' ? t('memory.memoLabel') : t('memory.expenseLabel')}</AppText>
            </Pressable>
          );
        })}
      </View>
      {type === 'expense' ? (
        <View style={[styles.panel, square, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <FloatingTextField
            label={t('memory.amount')}
            value={displayAmount(amount, language)}
            onChangeText={value => setAmount(normalizeAmount(value))}
            keyboardType="decimal-pad"
            placeholder={displayAmount('0.00', language)}
            style={styles.amountInput}
          />
        </View>
      ) : null}
      <View style={styles.writing} onLayout={event => { memoryInputOffset.current = event.nativeEvent.layout.y; }}>
        <EntityInput
          label={t('memory.notesLabel')}
          placeholder={t('memory.writePlaceholder')}
          value={content}
          onChangeText={setContent}
          autoFocus={autoFocus}
          highlights={highlights}
          onHighlightsChange={setHighlights}
          highlightPalette={highlightPalette}
          multiline
          editor
          showMarkerDock={false}
          onFocus={handleMemoryFocus}
          onBlur={handleMemoryBlur}
          onInputPress={() => setKeyboardEditingMemory(true)}
        />
        <AppText muted style={styles.helper}>{t('memory.markerHint')}</AppText>
      </View>
      <View style={[styles.panel, square, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText bold style={styles.panelTitle}>{t('memory.details')}</AppText>
        <View style={styles.dateFields}>
          <View style={styles.dateField}>
            <DateField weekStartsOn={weekStartsOn} label={t('common.date')} value={occurredAt}
              onOpen={Keyboard.dismiss} onChange={date => setOccurredAt(date)} mode="date" />
          </View>
          <View style={styles.dateField}>
            <DateField weekStartsOn={weekStartsOn} label={t('common.time')} value={occurredAt}
              onChange={date => {
                const next = new Date(occurredAt);
                next.setHours(date.getHours(), date.getMinutes());
                setOccurredAt(next);
              }} onOpen={Keyboard.dismiss} mode="time" />
          </View>
        </View>
      </View>
      {memory ? <Button title={t('memory.delete')} onPress={remove} danger disabled={saving} /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: 18 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  title: { flex: 1, fontSize: 19, lineHeight: 26 },
  saveButton: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  square: { borderRadius: 0 },
  modeSwitch: { flexDirection: 'row', borderWidth: 1, padding: 4, borderRadius: 16, gap: 4 },
  mode: {
    flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 12, borderWidth: 1, borderColor: 'transparent',
  },
  panel: { padding: 14, gap: 10, borderWidth: 1, borderRadius: 16 },
  panelTitle: { fontSize: 16, lineHeight: 22 },
  amountInput: { fontSize: 24, lineHeight: 30, minHeight: 54 },
  writing: { gap: 6 },
  dateFields: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dateField: { flex: 1, minWidth: 0 },
  keyboardAccessory: { paddingHorizontal: 8, paddingVertical: 4 },
  helper: { fontSize: 12, lineHeight: 17 },
});
