import { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Memory, MemoryType } from '../domain';
import { deleteMemory, saveMemory } from '../database';
import EntityInput from './EntityInput';
import { AppText, Button, DateField, Page, TextField } from './ui';

function formatAmountInput(value: string) {
  const [integer, ...fraction] = value.split('.');
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction.length ? `${groupedInteger}.${fraction.join('.')}` : groupedInteger;
}

type Props = {
  memory: Memory | null;
  onClose: () => void;
};

export default function MemoryEditor({
  memory,
  onClose,
}: Props) {
  const [type, setType] = useState<MemoryType>(memory?.type ?? 'memo');
  const [content, setContent] = useState(memory?.content ?? '');
  const [amount, setAmount] = useState(
    memory?.amount == null ? '' : String(memory.amount),
  );
  const [occurredAt, setOccurredAt] = useState(
    memory ? new Date(memory.occurredAt) : new Date(),
  );
  const [saving, setSaving] = useState(false);

  const close = () => {
    if (!saving) onClose();
  };

  const submit = async () => {
    if (!content.trim()) {
      Alert.alert('Memory text required', 'Write something before saving.');
      return;
    }
    const numericAmount = type === 'expense' ? Number(amount) : null;
    if (
      type === 'expense' &&
      (!/^\d{1,15}(\.\d{1,2})?$/.test(amount) ||
        !Number.isFinite(numericAmount) ||
        numericAmount! < 0)
    ) {
      Alert.alert('Invalid amount', 'Enter a non-negative expense amount.');
      return;
    }
    setSaving(true);
    try {
      await saveMemory({
        id: memory?.id,
        content: content.trim(),
        type,
        amount: numericAmount,
        occurredAt: occurredAt.toISOString(),
      });
      onClose();
    } catch (error) {
      Alert.alert('Could not save memory', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!memory || saving) return;
    Alert.alert('Delete memory?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteMemory(memory.id);
            onClose();
          } catch (error) {
            Alert.alert('Could not delete memory', error instanceof Error ? error.message : String(error));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <Page style={styles.page}>
        <View style={styles.header}>
          <Pressable onPress={close}><AppText accent>{'< CLOSE'}</AppText></Pressable>
          <AppText bold accent>{memory ? 'EDIT MEMORY' : 'NEW MEMORY'}</AppText>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.typeRow}>
          {(['memo', 'expense'] as const).map(item => (
            <Button
              key={item}
              title={item.toUpperCase()}
              secondary={type !== item}
              onPress={() => setType(item)}
              style={styles.typeButton}
            />
          ))}
        </View>
        {type === 'expense' ? (
          <>
            <View style={styles.expenseFields}>
              <View style={styles.amountField}>
                <TextField
                  label="AMOUNT"
                  value={formatAmountInput(amount)}
                  onChangeText={value => setAmount(value.replace(/[^\d.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                />
              </View>
              <DateField
                label="DATE"
                value={occurredAt}
                onChange={date => setOccurredAt(date)}
                mode="date"
                compact
              />
              <DateField
                label="TIME"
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
            <View style={styles.expenseContent}>
              <EntityInput
                label="MEMORY"
                value={content}
                onChangeText={setContent}
                multiline
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.memoDateFields}>
              <DateField
                label="DATE"
                value={occurredAt}
                onChange={date => setOccurredAt(date)}
                mode="date"
                compact
              />
              <DateField
                label="TIME"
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
            <EntityInput
              label="MEMORY"
              value={content}
              onChangeText={setContent}
              multiline
            />
          </>
        )}
        <AppText muted style={styles.helper}>
          #tag · @person · &place are linked automatically when saved.
        </AppText>
        <Button
          title={saving ? 'SAVING…' : 'SAVE MEMORY'}
          onPress={submit}
          disabled={saving}
        />
        {memory && (
          <Button
            title="DELETE MEMORY"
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
  typeRow: { flexDirection: 'row', gap: 8 },
  typeButton: { flex: 1 },
  memoDateFields: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  expenseFields: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  amountField: { flex: 1.1, minWidth: 0 },
  expenseContent: { width: '100%' },
  helper: { fontSize: 11 },
});
