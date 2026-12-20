import { displayAmount, errorMessage, normalizeAmount, useLocale } from '../locale';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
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
import EntityInput from './EntityInput';
import { AppText, Button, DateField, FloatingTextField, Page } from './ui';
import TabBar from './TabBar';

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
  onClose,
}: Props) {
  const { direction, language, t } = useLocale();
  const { theme, weekStartsOn } = useTheme();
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
  const [markerDock, setMarkerDock] = useState<ReactNode | null>(null);
  const [keyboardEditingMemory, setKeyboardEditingMemory] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const memoryInputOffset = useRef(0);
  const scrollOffset = useRef(0);
  const restoreScrollOffset = useRef(0);
  const memoryInputFocused = useRef(false);
  const memoryKeyboardIsOpen = useRef(false);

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
      if (!memoryKeyboardIsOpen.current) return;
      memoryKeyboardIsOpen.current = false;
      setKeyboardEditingMemory(false);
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
  };

  const handleMemoryBlur = () => {
    memoryInputFocused.current = false;
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!keyboardEditingMemory) {
      scrollOffset.current = event.nativeEvent.contentOffset.y;
    }
  };

  const close = () => {
    if (!saving) onClose();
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

  return (
    <Page
      style={styles.page}
      keyboardAware
      scrollRef={scrollRef}
      onScroll={handleScroll}
      footer={keyboardEditingMemory && markerDock ? (
        <View style={[styles.keyboardAccessory, { backgroundColor: theme.background }]}>
          {markerDock}
        </View>
      ) : null}
    >
        <View style={styles.header}>
          <Pressable onPress={close}><AppText accent>{direction === 'rtl' ? t('common.close') + ' ›' : '‹ ' + t('common.close')}</AppText></Pressable>
          <AppText bold accent>{memory ? t('memory.edit') : t('memory.new')}</AppText>
          <View style={styles.headerSpacer} />
        </View>
        <TabBar items={['memo', 'expense'] as const} labels={{ memo: t('memory.memo'), expense: t('memory.expense') }} selected={type} onSelect={setType} swipeEnabled />
        {type === 'expense' ? (
          <>
            <View style={styles.expenseFields}>
              <View style={styles.amountField}>
                <FloatingTextField
                  label={t('memory.amount')}
                  value={displayAmount(amount, language)}
                  onChangeText={value => setAmount(normalizeAmount(value))}
                  keyboardType="decimal-pad"
                  placeholder={displayAmount('0.00', language)}
                />
              </View>
              <DateField
                weekStartsOn={weekStartsOn}
                label={t('common.date')}
                value={occurredAt}
                onChange={date => setOccurredAt(date)}
                mode="date"
                compact
              />
              <DateField
                weekStartsOn={weekStartsOn}
                label={t('common.time')}
                value={occurredAt}
                onChange={date => {
                  const next = new Date(occurredAt);
                  next.setHours(date.getHours(), date.getMinutes());
                  setOccurredAt(next);
                }}
                mode="time"
                compact
              />
            </View>
            <View
              style={styles.expenseContent}
              onLayout={event => { memoryInputOffset.current = event.nativeEvent.layout.y; }}
            >
              <EntityInput
                label={t('memory.body')}
                value={content}
                onChangeText={setContent}
                autoFocus={autoFocus}
                highlights={highlights}
                onHighlightsChange={setHighlights}
                highlightPalette={highlightPalette}
                multiline
                showMarkerDock={!keyboardEditingMemory}
                onMarkerDockReady={setMarkerDock}
                onFocus={handleMemoryFocus}
                onBlur={handleMemoryBlur}
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.memoDateFields}>
              <DateField
                weekStartsOn={weekStartsOn}
                label={t('common.date')}
                value={occurredAt}
                onChange={date => setOccurredAt(date)}
                mode="date"
                compact
              />
              <DateField
                weekStartsOn={weekStartsOn}
                label={t('common.time')}
                value={occurredAt}
                onChange={date => {
                  const next = new Date(occurredAt);
                  next.setHours(date.getHours(), date.getMinutes());
                  setOccurredAt(next);
                }}
                mode="time"
                compact
              />
            </View>
            <View onLayout={event => { memoryInputOffset.current = event.nativeEvent.layout.y; }}>
              <EntityInput
                label={t('memory.body')}
                value={content}
                onChangeText={setContent}
                autoFocus={autoFocus}
                highlights={highlights}
                onHighlightsChange={setHighlights}
                highlightPalette={highlightPalette}
                multiline
                showMarkerDock={!keyboardEditingMemory}
                onMarkerDockReady={setMarkerDock}
                onFocus={handleMemoryFocus}
                onBlur={handleMemoryBlur}
              />
            </View>
          </>
        )}
        <AppText muted style={styles.helper}>
          {t('memory.markerHint')}
        </AppText>
        <Button
          title={saving ? t('memory.saving') : t('memory.save')}
          onPress={submit}
          disabled={saving}
        />
        {memory && (
          <Button
            title={t('memory.delete')}
            onPress={remove}
            danger
            disabled={saving}
          />
        )}
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
  },
  headerSpacer: { width: 52 },
  memoDateFields: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  expenseFields: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  amountField: { flex: 1.1, minWidth: 0 },
  expenseContent: { width: '100%' },
  keyboardAccessory: { paddingHorizontal: 16, paddingVertical: 8 },
  helper: { fontSize: 11 },
});
