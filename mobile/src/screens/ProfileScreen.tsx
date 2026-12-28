import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import MemoryCard from '../components/MemoryCard';
import MemorySortToggle from '../components/MemorySortToggle';
import { ProfileAction, ProfileAvatar, ProfileIcon } from '../components/ProfileControls';
import TopEntities from '../components/TopEntities';
import { AppText, BackButton, Page } from '../components/ui';
import {
  getAvatarUri, getEntityMemoryOverview, getEntityMemoryPage, getPersonById, getTagById,
} from '../database';
import { extractEntities, Memory, Person } from '../domain';
import { errorMessage, textDirection, useLocale } from '../locale';
import { animateExpansion, useReducedMotion } from '../motion';
import { Profile, ProfileKind, profilePath } from '../profile';
import { useTheme } from '../theme';
import { useMemoryList } from '../useMemoryList';
import { useProfileNavigation } from '../useProfileNavigation';
import ProfileForm from './ProfileForm';

export default function ProfileScreen({ kind }: { kind: ProfileKind }) {
  const { id, edit } = useLocalSearchParams<{ id?: string; edit?: string }>();
  const router = useRouter();
  const { t } = useLocale();
  const [profile, setProfile] = useState<Profile | null>();
  const [failure, setFailure] = useState<Error>();
  const previouslyLoaded = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!id) return;
    let active = true;
    setFailure(undefined);
    const lookup = kind === 'person' ? getPersonById : getTagById;
    lookup(Number(id)).then(result => {
      if (!active) return;
      // The same profile may have been deleted farther down a chain of related profiles.
      if (!result && previouslyLoaded.current && router.canGoBack()) {
        router.back();
        return;
      }
      previouslyLoaded.current = Boolean(result);
      setProfile(result);
    }).catch(error => {
      if (active) setFailure(error);
    });
    return () => { active = false; };
  }, [kind, id, router]));

  if (failure || (id && !profile)) {
    return (
      <Page>
        <BackButton onPress={() => router.back()} />
        <AppText>{failure ? errorMessage(failure, t)
          : profile === null ? t(`${kind}.notFound`) : t(`${kind}.loading`)}</AppText>
      </Page>
    );
  }
  if (!id || !profile || edit === '1') return <ProfileForm kind={kind} profile={profile ?? null} />;
  return <ProfileMemories kind={kind} profile={profile} />;
}

function ProfileMemories({ kind, profile }: { kind: ProfileKind; profile: Profile }) {
  const router = useRouter();
  const { t, direction, formatNumber } = useLocale();
  const reducedMotion = useReducedMotion();
  const openProfile = useProfileNavigation();
  const { id } = profile;
  const person = 'mentionKey' in profile ? profile : null;
  const marker = 'mentionKey' in profile ? '@' + profile.mentionKey : '#' + profile.name;
  const title = person?.fullName.trim() || marker;
  const excluded = useMemo(() => extractEntities(marker), [marker]);
  const list = useMemoryList(
    useCallback((limit, offset, order) => getEntityMemoryPage(kind, id, limit, offset, order), [kind, id]),
    useCallback(() => getEntityMemoryOverview(kind, id), [kind, id]),
  );
  const editMemory = useCallback((memory: Memory) => {
    router.push({ pathname: '/memory-editor', params: { id: String(memory.id) } });
  }, [router]);
  const [compact, setCompact] = useState(false);
  const [titleOpacity] = useState(() => new Animated.Value(0));
  const identityBottom = useRef(76);
  useEffect(() => {
    const animation = Animated.timing(titleOpacity, {
      toValue: compact ? 1 : 0, duration: reducedMotion ? 0 : 160, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [compact, reducedMotion, titleOpacity]);

  const header = (
    <View style={styles.bar}>
      <ProfileAction name="back" label={t('common.back')} onPress={() => router.back()} />
      <Animated.View style={{ flex: 1, opacity: titleOpacity }} aria-hidden={!compact}>
        <AppText bold numberOfLines={1} contentDirection={textDirection(title, direction)}
          style={styles.compactTitle}>{title}</AppText>
      </Animated.View>
      <ProfileAction name="edit" label={t(`${kind}.edit`)}
        onPress={() => router.push({ pathname: profilePath(kind), params: { id: String(id), edit: '1' } })} />
    </View>
  );

  return (
    <Page header={header} style={styles.page} scrollEventThrottle={32} onScroll={event => {
      setCompact(event.nativeEvent.contentOffset.y >= identityBottom.current);
      void list.onScroll(event);
    }}>
      <View style={styles.identity} onLayout={({ nativeEvent: { layout } }) => {
        identityBottom.current = layout.y + layout.height;
      }}>
        <ProfileAvatar uri={person?.avatarPath ? getAvatarUri(person.avatarPath) : null}
          initial={person ? person.mentionKey : '#'} size={person ? 66 : 54} />
        <View style={styles.names}>
          <AppText bold contentDirection={textDirection(title, direction)} style={styles.title}>{title}</AppText>
          {title !== marker && <AppText accent contentDirection={textDirection(marker, direction)}
            style={styles.handle}>{marker}</AppText>}
        </View>
      </View>
      {person && <PersonDetails person={person} reducedMotion={reducedMotion} />}
      <TopEntities tags={list.summary?.topTags ?? []} mentions={list.summary?.topPeople ?? []}
        onSelect={openProfile} />
      <View style={styles.list}>
        <View style={styles.section}>
          <AppText bold style={styles.sectionTitle}>{t('tabs.memories')}</AppText>
          <View style={styles.count}>
            {list.summary && <AppText muted>{formatNumber(list.totalMemories)}</AppText>}
          </View>
          {list.totalMemories > 1 && <MemorySortToggle order={list.sortOrder} onToggle={list.toggleSortOrder} />}
        </View>
        {list.failure ? <AppText muted>{errorMessage(list.failure, t)}</AppText>
          : list.memories.length === 0 && (
            <AppText muted>{t(list.loading ? 'timeline.loading' : 'memory.noLinked')}</AppText>
          )}
        {list.memories.map(memory => (
          <MemoryCard key={memory.id} memory={memory} excluded={excluded}
            onEdit={editMemory} onProfile={openProfile} reducedMotion={reducedMotion} />
        ))}
        {list.loadingMore && <AppText muted>{t('common.loadingMore')}</AppText>}
      </View>
    </Page>
  );
}

function PersonDetails({ person, reducedMotion }: { person: Person; reducedMotion: boolean }) {
  const { t, formatDate, direction } = useLocale();
  const { theme } = useTheme();
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      {person.description ? (
        <AppText contentDirection={textDirection(person.description, direction)}
          style={styles.description}>{person.description}</AppText>
      ) : null}
      {(person.birthdate || person.phoneNumber) ? (
        <View style={[styles.details, { backgroundColor: theme.surface },
          theme.terminal && { borderWidth: 1, borderRadius: 0, borderColor: theme.border }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
            onPress={() => {
              animateExpansion(reducedMotion);
              setExpanded(value => !value);
            }}
            style={({ pressed }) => [styles.detailsRow, pressed && { opacity: 0.6 }]}>
            <AppText bold>{t('person.details')}</AppText>
            <ProfileIcon name={expanded ? 'up' : 'down'} color={theme.muted} size={19} />
          </Pressable>
          {expanded && (
            <View style={styles.detailValues}>
              {person.birthdate ? <View style={styles.value}>
                <AppText muted>{t('person.birthdate')}</AppText>
                <AppText>{formatDate(new Date(person.birthdate + 'T12:00:00'),
                  { day: 'numeric', month: 'long', year: 'numeric' })}</AppText>
              </View> : null}
              {person.phoneNumber ? <View style={styles.value}>
                <AppText muted>{t('person.phone')}</AppText>
                <AppText contentDirection="ltr">{person.phoneNumber}</AppText>
              </View> : null}
            </View>
          )}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, minHeight: 50 },
  compactTitle: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  names: { flex: 1, gap: 3 },
  title: { fontSize: 22, lineHeight: 29 },
  handle: { fontSize: 15, lineHeight: 21 },
  description: { fontSize: 15, lineHeight: 22 },
  details: { borderRadius: 14, paddingHorizontal: 14 },
  detailsRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailValues: { gap: 10, paddingBottom: 14 },
  value: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8 },
  list: { gap: 10 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36 },
  sectionTitle: { fontSize: 17, lineHeight: 24, flexShrink: 1 },
  count: { flex: 1 },
});
