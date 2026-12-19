import { errorMessage, useLocale } from '../locale';
import { useCallback, useRef, useState } from 'react';
import { Alert, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  deleteTag,
  EntityMemoryOverview,
  getEntityMemoryOverview,
  getEntityMemoryPage,
  saveTag,
} from '../database';
import { Memory, Tag } from '../domain';
import { useTheme } from '../theme';
import MemoryCard from '../components/MemoryCard';
import MemorySortToggle from '../components/MemorySortToggle';
import TopEntities from '../components/TopEntities';
import { AppText, Button, Card, FloatingTextField, Page } from '../components/ui';

const MEMORY_BATCH_SIZE = 40;
const SCROLL_LOAD_THRESHOLD = 240;
const emptyOverview: EntityMemoryOverview = { total: 0, topTags: [], topPeople: [] };

export default function TagEditorScreen({
  tag,
  onClose,
}: {
  tag: Tag | null;
  onClose: () => void;
}) {
  const { direction, t } = useLocale();
  const { theme } = useTheme();
  const [tab, setTab] = useState<'memories' | 'edit'>(tag ? 'memories' : 'edit');
  const [name, setName] = useState(tag?.name ?? '');
  const [linkedMemories, setLinkedMemories] = useState<Memory[]>([]);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [overview, setOverview] = useState<EntityMemoryOverview>(emptyOverview);
  const [loadingMemories, setLoadingMemories] = useState(Boolean(tag));
  const [loadingMore, setLoadingMore] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const loadMoreLock = useRef(false);
  const requestGeneration = useRef(0);
  const toggleSortOrder = () => {
    requestGeneration.current += 1;
    loadMoreLock.current = false;
    setLoadingMore(false);
    setSortOrder(order => order === 'newest' ? 'oldest' : 'newest');
  };
  const topTags = overview.topTags;
  const topMentions = overview.topPeople;

  useFocusEffect(
    useCallback(() => {
      if (!tag) return;
      let active = true;
      const generation = ++requestGeneration.current;
      setLoadingMemories(true);
      setLoadingMore(false);
      setLinkedMemories([]);
      setOverview(emptyOverview);
      setFailure(null);
      Promise.all([
        getEntityMemoryPage('tag', tag.id, MEMORY_BATCH_SIZE, 0, sortOrder),
        getEntityMemoryOverview('tag', tag.id),
      ])
        .then(([page, entityOverview]) => {
          if (!active) return;
          setLinkedMemories(page.items);
          setOverview(entityOverview);
        })
        .catch(error => {
          if (active) {
            setFailure(error instanceof Error ? error : new Error(String(error)));
          }
        })
        .finally(() => {
          if (active) setLoadingMemories(false);
        });
      return () => {
        active = false;
        if (requestGeneration.current === generation) {
          requestGeneration.current += 1;
        }
        loadMoreLock.current = false;
      };
    }, [sortOrder, tag]),
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (
      tab !== 'memories' ||
      !tag ||
      loadingMemories ||
      loadingMore ||
      loadMoreLock.current ||
      linkedMemories.length >= overview.total
    ) return;
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if (
      contentOffset.y + layoutMeasurement.height >=
      contentSize.height - SCROLL_LOAD_THRESHOLD
    ) {
      loadMoreLock.current = true;
      setLoadingMore(true);
      const generation = requestGeneration.current;
      getEntityMemoryPage('tag', tag.id, MEMORY_BATCH_SIZE, linkedMemories.length, sortOrder)
        .then(page => {
          if (requestGeneration.current === generation) {
            setLinkedMemories(current => [...current, ...page.items]);
          }
        })
        .catch(error => {
          if (requestGeneration.current === generation) {
            setFailure(error instanceof Error ? error : new Error(String(error)));
          }
        })
        .finally(() => {
          if (requestGeneration.current === generation) {
            loadMoreLock.current = false;
            setLoadingMore(false);
          }
        });
    }
  };

  const submit = async () => {
    try {
      await saveTag({ ...(tag ? { id: tag.id } : {}), name });
      onClose();
    } catch (error) {
      Alert.alert(t('tag.saveFailed'), errorMessage(error, t));
    }
  };

  const remove = () => {
    if (!tag) return;
    Alert.alert(t('tag.deleteConfirm'), t('tag.deleteExplanation'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTag(tag.id);
            onClose();
          } catch (error) {
            Alert.alert(t('tag.deleteFailed'), errorMessage(error, t));
          }
        },
      },
    ]);
  };

  return (
    <Page style={styles.page} onScroll={onScroll}>
      <Pressable onPress={onClose} style={styles.backButton}>
        <AppText accent>{direction === 'rtl' ? t('common.back') + ' ›' : '‹ ' + t('common.back')}</AppText>
      </Pressable>
      <View style={styles.tagHeader}>
        <View style={[styles.tagMark, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surfaceRaised, borderColor: theme.green }]}>
          <AppText bold accent style={styles.tagGlyph}>#</AppText>
        </View>
        <View style={styles.tagHeading}>
          <AppText bold accent style={styles.tagName} numberOfLines={1}>
            #{name.trim().replace(/^#/, '') || t('editor.tag')}
          </AppText>
          <AppText bold accent style={styles.title}>
            {tag ? '' : t('tag.new')}
          </AppText>
        </View>
      </View>
      {tag ? <TopEntities tags={topTags} mentions={topMentions} /> : null}
      {tag ? (
        <View style={[styles.tabs, { borderBottomColor: theme.border }]}>
          {(['memories', 'edit'] as const).map(item => (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item }}
              onPress={() => setTab(item)}
              style={[styles.tab, tab === item && { borderBottomColor: theme.green }]}
            >
              <AppText bold accent={tab === item}>{t(item === 'memories' ? 'tabs.memories' : 'tabs.edit')}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
      {tab === 'memories' && tag ? (
        <View style={styles.linkedMemories}>
          <View style={styles.memorySectionHeader}>
            <AppText bold accent>{t('memory.linked', { count: overview.total })}</AppText>
            <MemorySortToggle
              order={sortOrder}
              onToggle={toggleSortOrder}
            />
          </View>
          {failure ? <Card><AppText>{errorMessage(failure, t)}</AppText></Card> : null}
          {loadingMemories && !linkedMemories.length ? (
            <AppText muted>{t('timeline.loading')}</AppText>
          ) : linkedMemories.length ? (
            linkedMemories.map(memory => <MemoryCard key={memory.id} memory={memory} />)
          ) : (
            <Card><AppText muted>{t('memory.noLinked')}</AppText></Card>
          )}
          {loadingMore ? <AppText muted>{t('common.loadingMore')}</AppText> : null}
        </View>
      ) : (
        <View style={styles.form}>
          <FloatingTextField
            label={t('common.name')}
            value={name}
            onChangeText={setName}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('tag.example')}
          />
          <AppText muted style={styles.hint}>
            {t('tag.usage', { marker: `#${name.trim().replace(/^#/, '') || t('editor.tag')}` })}
          </AppText>
          <Button title={t('tag.save')} onPress={submit} />
          {tag ? <Button title={t('tag.delete')} danger onPress={remove} /> : null}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  terminalSquare: { borderRadius: 0 },
  page: { gap: 14 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 2 },
  tagHeader: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  tagHeading: { flex: 1, gap: 3 },
  tagName: { fontSize: 18 },
  title: { fontSize: 19, letterSpacing: 1.5 },
  tagMark: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagGlyph: { fontSize: 32 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  form: { gap: 14 },
  hint: { fontSize: 10 },
  linkedMemories: { gap: 10 },
  memorySectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
