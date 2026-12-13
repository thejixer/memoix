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
  const [failure, setFailure] = useState<string | null>(null);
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
            setFailure(error instanceof Error ? error.message : String(error));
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
            setFailure(error instanceof Error ? error.message : String(error));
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
        Alert.alert('Photo permission required', 'Allow photo access to choose an avatar.');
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
      Alert.alert('Could not choose avatar', error instanceof Error ? error.message : String(error));
    }
  };

  const save = async () => {
    if (!mentionKey.trim()) {
      Alert.alert('Handle required', 'Enter the handle used in @mentions.');
      return;
    }
    if (birthdate && !isValidDate(birthdate)) {
      Alert.alert('Invalid birthdate', 'Choose a valid calendar date.');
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
      Alert.alert('Could not save person', error instanceof Error ? error.message : String(error));
    }
  };

  const remove = () => {
    if (!person) return;
    Alert.alert('Delete person?', 'Their linked memories will remain, but the person association is removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePerson(person.id);
            onClose();
          } catch (error) {
            Alert.alert('Could not delete person', error instanceof Error ? error.message : String(error));
          }
        },
      },
    ]);
  };

  return (
    <Page style={styles.page} onScroll={onScroll}>
      <Pressable onPress={onClose} style={styles.backButton}>
        <AppText accent>{'< BACK'}</AppText>
      </Pressable>
      <View style={styles.personHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose person avatar"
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
          <AppText muted style={styles.avatarLabel}>CHOOSE AVATAR</AppText>
        </Pressable>
        <View style={styles.personHeading}>
          <AppText bold accent style={styles.handle}>
            @{mentionKey.trim().replace(/^@/, '') || 'handle'}
          </AppText>
          {fullName.trim() ? (
            <AppText muted numberOfLines={1}>{fullName.trim()}</AppText>
          ) : null}
          <AppText bold accent style={styles.title}>
            {person ? '' : 'NEW PERSON'}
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
            <AppText bold accent={tab === item}>{item.toUpperCase()}</AppText>
          </Pressable>
        ))}
      </View>
      {tab === 'memories' ? (
        <View style={styles.memories}>
          <View style={styles.memorySectionHeader}>
            <AppText bold accent>LINKED MEMORIES · {overview.total}</AppText>
            <MemorySortToggle
              order={sortOrder}
              onToggle={toggleSortOrder}
            />
          </View>
          {failure ? <Card><AppText>{failure}</AppText></Card> : null}
          {loadingMemories && !linkedMemories.length ? (
            <AppText muted>Loading memories…</AppText>
          ) : linkedMemories.length ? (
            linkedMemories.map(memory => <MemoryCard key={memory.id} memory={memory} />)
          ) : (
            <Card><AppText muted>No linked memories yet.</AppText></Card>
          )}
          {loadingMore ? <AppText muted>Loading more…</AppText> : null}
        </View>
      ) : (
        <View style={styles.form}>
          <FloatingTextField
            label="Handle"
            value={mentionKey}
            onChangeText={setMentionKey}
            placeholder="e.g. ali"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FloatingTextField
            label="Full name"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Display name"
          />
          <OptionalDateField
            weekStartsOn={weekStartsOn}
            label="BIRTHDATE"
            value={birthdate ? new Date(`${birthdate}T12:00:00`) : null}
            onChange={date => setBirthdate(date ? localDateKey(date) : '')}
          />
          <FloatingTextField
            label="PHONE NUMBER"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            keyboardType="phone-pad"
            placeholder="Optional"
          />
          <FloatingTextField
            label="DESCRIPTION"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="A few details about this person"
          />
          <AppText muted style={styles.hint}>
            Memories use @{mentionKey.trim().replace(/^@/, '') || 'handle'}; the full name is only for display.
          </AppText>
          <Button title="SAVE PERSON" onPress={save} />
          {person ? <Button title="DELETE PERSON" danger onPress={remove} /> : null}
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
