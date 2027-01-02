import { displayAmount, errorMessage, normalizeAmount, useLocale } from '../locale';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreventRemove } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import {
  Alert,
  Keyboard,
  Platform,
  PanResponder,
  Pressable,
  TextInput,
  StyleSheet,
  View,
} from 'react-native';
import { Memory, MemoryType, TextHighlight } from '../domain';
import { deleteMemory, getHighlightPalette, saveMemory } from '../database';
import { useTheme } from '../theme';
import { DEFAULT_HIGHLIGHT_COLORS, trimHighlights } from '../textHighlights';
import EntityInput, { EntityMarkerControls, EntityMarkerDock } from './EntityInput';
import { AppText, DateField, Page } from './ui';

function subscribeToKeyboard(update: () => void) {
  const show = Keyboard.addListener('keyboardDidShow', update);
  const hide = Keyboard.addListener('keyboardDidHide', update);
  return () => {
    show.remove();
    hide.remove();
  };
}

const keyboardVisible = () => Keyboard.isVisible();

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
  const { bottom } = useSafeAreaInsets();
  const keyboardOpen = useSyncExternalStore(subscribeToKeyboard, keyboardVisible, () => false);
  const [writing, setWriting] = useState(false);
  const showMarkers = writing && keyboardOpen;
  const markerControls = useRef<EntityMarkerControls>(null);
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
        originalContent: memory?.content,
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
  const saveColor = themeName === 'Pink' ? theme.black : theme.background;
  return (
    <Page
      keyboardAware
      style={styles.page}
      header={
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')}
            disabled={saving} onPress={close} style={styles.icon}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="m6 6 12 12M18 6 6 18" stroke={theme.white} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          </Pressable>
          <View accessibilityRole="tablist" {...modeSwipe.panHandlers}
            style={[styles.switch, square, { backgroundColor: theme.surfaceRaised }]}>
            {(['memo', 'expense'] as const).map(mode => {
              const selected = type === mode;
              return (
                <Pressable key={mode} accessibilityRole="tab" accessibilityState={{ selected }}
                  onPress={() => setType(mode)}
                  style={[styles.mode, square, selected && { backgroundColor: theme.green + '20' }]}>
                  <AppText bold={selected} accent={selected} muted={!selected} style={styles.modeText}>
                    {mode === 'memo' ? t('memory.memoLabel') : t('memory.expenseLabel')}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {memory ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('memory.delete')}
              disabled={saving} onPress={remove} style={styles.icon}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"
                  stroke={theme.danger} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
          ) : <View style={styles.icon} />}
        </View>
      }
      footer={
        <View style={[styles.actions, { paddingBottom: keyboardOpen ? 8 : bottom + 12 }]}>
          {showMarkers && (
            <EntityMarkerDock onSelect={marker => markerControls.current?.insertMarker(marker)} />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.save')}
            accessibilityState={{ disabled: saving, busy: saving }} disabled={saving} onPress={submit}
            style={({ pressed }) => [styles.save, !showMarkers && styles.fill, square,
              { backgroundColor: theme.green, opacity: pressed || saving ? 0.7 : 1 }]}>
            <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
              <Path d="m4.5 12 5 5 10-10" stroke={saveColor} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <AppText bold style={[styles.saveText, { color: saveColor }]}>
              {saving ? t('memory.saving') : t('common.save')}
            </AppText>
          </Pressable>
        </View>
      }
    >
      <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border },
        theme.terminal && styles.terminalSheet]}>
        <View style={[styles.when, { borderBottomColor: theme.border }]}>
          <DateField label={t('picker.title')} value={occurredAt} mode="date" weekStartsOn={weekStartsOn}
            onOpen={Keyboard.dismiss} onChange={setOccurredAt} />
          <DateField label={t('common.time')} value={occurredAt} mode="time" onOpen={Keyboard.dismiss}
            onChange={date => {
              const next = new Date(occurredAt);
              next.setHours(date.getHours(), date.getMinutes());
              setOccurredAt(next);
            }} />
        </View>
        {type === 'expense' && (
          <TextInput
            accessibilityLabel={t('memory.amount')}
            keyboardType="decimal-pad"
            value={displayAmount(amount, language)}
            onChangeText={value => setAmount(normalizeAmount(value))}
            placeholder={displayAmount('0.00', language)}
            placeholderTextColor={theme.muted}
            selectionColor={theme.green}
            style={[styles.amount, { color: theme.green, fontFamily: theme.font, direction }]}
          />
        )}
        <EntityInput
          multiline
          markerControlsRef={markerControls}
          label={t('memory.notesLabel')}
          value={content}
          onChangeText={setContent}
          autoFocus={autoFocus}
          highlights={highlights}
          onHighlightsChange={setHighlights}
          highlightPalette={highlightPalette}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 14 },
  fill: { flex: 1 },
  square: { borderRadius: 0 },
  top: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8, paddingTop: 8, gap: 6,
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  switch: { flex: 1, maxWidth: 268, flexDirection: 'row', padding: 3, borderRadius: 16 },
  mode: { flex: 1, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  modeText: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  sheet: { flexGrow: 1, borderRadius: 20, paddingHorizontal: 6 },
  terminalSheet: { borderWidth: 1, borderRadius: 0 },
  when: {
    marginHorizontal: 12, paddingVertical: 4, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', alignItems: 'center', columnGap: 8, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  amount: {
    marginHorizontal: 12, paddingVertical: 6, minHeight: 54, fontSize: 30,
    fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'left',
  },
  actions: { paddingTop: 10, paddingHorizontal: 14, gap: 12, flexDirection: 'row', alignItems: 'center' },
  save: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingHorizontal: 18, minHeight: 48, borderRadius: 15, flexShrink: 1,
  },
  saveText: { fontSize: 16, lineHeight: 22, flexShrink: 1 },
});
