import { errorMessage, useLocale } from '../locale';
import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
	deletePerson,
	EntityMemoryOverview,
	getEntityMemoryOverview,
	getEntityMemoryPage,
	savePerson,
  getAvatarUri,
} from '../database';
import { localDateKey, Memory, Person } from '../domain';
import { useTheme } from '../theme';
import MemoryCard from '../components/MemoryCard';
import MemorySortToggle from '../components/MemorySortToggle';
import TopEntities from '../components/TopEntities';
import { AppText, Button, Card, FloatingTextField, OptionalDateField, Page } from '../components/ui';

const MEMORY_BATCH_SIZE = 40;
const SCROLL_LOAD_THRESHOLD = 240;
const emptyOverview: EntityMemoryOverview = {
	total: 0,
	topTags: [],
	topPeople: [],
};

export default function PersonEditorScreen({
  person,
  onClose,
}: {
  person: Person | null;
  onClose: () => void;
}) {
  const { direction, t } = useLocale();
  const { theme, weekStartsOn } = useTheme();
  const [tab, setTab] = useState<'memories' | 'edit'>(person ? 'memories' : 'edit');
  const [fullName, setFullName] = useState(person?.fullName ?? '');
  const [mentionKey, setMentionKey] = useState(person?.mentionKey ?? '');
  const [description, setDescription] = useState(person?.description ?? '');
  const [birthdate, setBirthdate] = useState(person?.birthdate ?? '');
  const [phoneNumber, setPhoneNumber] = useState(person?.phoneNumber ?? '');
  const [avatarUri, setAvatarUri] = useState<string | null>(
    person?.avatarPath ? getAvatarUri(person.avatarPath) : null,
  );
  const [linkedMemories, setLinkedMemories] = useState<Memory[]>([]);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [overview, setOverview] = useState<EntityMemoryOverview>(emptyOverview);
  const [loadingMemories, setLoadingMemories] = useState(Boolean(person));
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
      if (!person) return;
      let active = true;
      const generation = ++requestGeneration.current;
      setLoadingMemories(true);
      setLoadingMore(false);
      setLinkedMemories([]);
      setOverview(emptyOverview);
      setFailure(null);
      Promise.all([
        getEntityMemoryPage('person', person.id, MEMORY_BATCH_SIZE, 0, sortOrder),
        getEntityMemoryOverview('person', person.id),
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
    }, [person, sortOrder]),
  );

  const onScroll = (event: {
    nativeEvent: {
      contentOffset: { y: number };
      layoutMeasurement: { height: number };
      contentSize: { height: number };
    };
  }) => {
    if (
      tab !== 'memories' ||
      !person ||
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
      getEntityMemoryPage('person', person.id, MEMORY_BATCH_SIZE, linkedMemories.length, sortOrder)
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

  const pickAvatar = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t('person.photoPermission'), t('person.photoPermissionHint'));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      if (!result.canceled) {
        const thumbnail = await ImageManipulator.manipulateAsync(
          result.assets[0].uri,
          [{ resize: { width: 256, height: 256 } }],
          { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG },
        );
        setAvatarUri(thumbnail.uri);
      }
    } catch (error) {
      Alert.alert(t('person.avatarFailed'), errorMessage(error, t));
    }
  };

  const save = async () => {
    if (!mentionKey.trim()) {
      Alert.alert(t('person.handleRequired'), t('person.handleHint'));
      return;
    }
    if (birthdate && !isValidDate(birthdate)) {
      Alert.alert(t('person.invalidBirthdate'), t('person.birthdateHint'));
      return;
    }
    try {
      await savePerson({
        ...(person ? { id: person.id } : {}),
        mentionKey: mentionKey.trim().replace(/^@/, ''),
        fullName: fullName.trim(),
        description: description.trim(),
        birthdate: birthdate.trim() || null,
        phoneNumber: phoneNumber.trim(),
        avatarUri,
      });
      onClose();
    } catch (error) {
      Alert.alert(t('person.saveFailed'), errorMessage(error, t));
    }
  };

  const remove = () => {
    if (!person) return;
    Alert.alert(t('person.deleteConfirm'), t('person.deleteExplanation'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePerson(person.id);
            onClose();
          } catch (error) {
            Alert.alert(t('person.deleteFailed'), errorMessage(error, t));
          }
        },
      },
    ]);
  };

  return (
    <Page style={styles.page} keyboardAware onScroll={onScroll}>
      <Pressable onPress={onClose} style={styles.backButton}>
        <AppText accent>{direction === 'rtl' ? t('common.back') + ' ›' : '‹ ' + t('common.back')}</AppText>
      </Pressable>
      <View style={styles.personHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('person.chooseAvatarHint')}
          onPress={pickAvatar}
          style={styles.avatarButton}
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View
              style={[
                styles.avatar,
                styles.avatarEmpty,
                { backgroundColor: theme.surfaceRaised, borderColor: theme.green },
              ]}
            >
              <AppText accent style={styles.avatarGlyph}>
                {(mentionKey.trim().replace(/^@/, '') || '?').slice(0, 1).toUpperCase()}
              </AppText>
            </View>
          )}
          <AppText muted style={styles.avatarLabel}>{t('person.chooseAvatar')}</AppText>
        </Pressable>
        <View style={styles.personHeading}>
          <AppText bold accent style={styles.handle}>
            @{mentionKey.trim().replace(/^@/, '') || t('person.handleSuffix')}
          </AppText>
          {fullName.trim() ? (
            <AppText muted numberOfLines={1}>{fullName.trim()}</AppText>
          ) : null}
          <AppText bold accent style={styles.title}>
            {person ? '' : t('person.new')}
          </AppText>
        </View>
      </View>
      {person ? <TopEntities tags={topTags} mentions={topMentions} /> : null}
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
      {tab === 'memories' ? (
        <View style={styles.memories}>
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
            label={t('person.handle')}
            value={mentionKey}
            onChangeText={setMentionKey}
            placeholder={t('person.handleExample')}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FloatingTextField
            label={t('person.fullName')}
            value={fullName}
            onChangeText={setFullName}
            placeholder={t('person.displayName')}
          />
          <OptionalDateField
            weekStartsOn={weekStartsOn}
            label={t('person.birthdate')}
            value={birthdate ? new Date(`${birthdate}T12:00:00`) : null}
            onChange={date => setBirthdate(date ? localDateKey(date) : '')}
          />
          <FloatingTextField
            label={t('person.phone')}
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            keyboardType="phone-pad"
            placeholder={t('person.optional')}
          />
          <FloatingTextField
            label={t('person.description')}
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder={t('person.descriptionHint')}
          />
          <AppText muted style={styles.hint}>
            {t('person.usage', { marker: `@${mentionKey.trim().replace(/^@/, '') || t('person.handleSuffix')}` })}
          </AppText>
          <Button title={t('person.save')} onPress={save} />
          {person ? <Button title={t('person.delete')} danger onPress={remove} /> : null}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: 14 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 2 },
  personHeader: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  personHeading: { flex: 1, gap: 3 },
  handle: { fontSize: 18 },
  title: { fontSize: 19, letterSpacing: 1.5 },
  avatarButton: { alignItems: 'center', gap: 4, paddingVertical: 4 },
  avatarLabel: { fontSize: 8 },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  avatarEmpty: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlyph: { fontSize: 26 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  form: { gap: 14 },
  memories: { gap: 10 },
  memorySectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { fontSize: 10 },
});

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && localDateKey(date) === value;
}
