import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollViewInstance, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Calendar } from '../calendar';
import { ActivityPosition } from '../components/ActivityHeatmap';
import EntityInput, { EntityMarkerControls, EntityMarkerDock } from '../components/EntityInput';
import MemoryAnalytics from '../components/MemoryAnalytics';
import MemoryCard from '../components/MemoryCard';
import { ProfileIcon } from '../components/ProfileControls';
import TabBar from '../components/TabBar';
import TimelineHeader from '../components/TimelineHeader';
import TopEntities from '../components/TopEntities';
import { AppText, Page } from '../components/ui';
import { getBirthdayPeople, getMemoryPage, getMemoryTopEntities } from '../database';
import { extractEntities, getUpcomingBirthdays, Memory, UpcomingBirthday } from '../domain';
import { errorMessage, textDirection, useLocale } from '../locale';
import { animateExpansion, useReducedMotion } from '../motion';
import { useTheme } from '../theme';
import { allTime, Bounds, initialYear, markersIn } from '../timeline';
import { useKeyboardOpen } from '../useKeyboardOpen';
import { useMemoryList } from '../useMemoryList';
import { useProfileNavigation } from '../useProfileNavigation';

type Tab = 'memories' | 'analytics';
type Exploration = { year: number; calendar: Calendar; restore?: ActivityPosition };
type ReturnPoint = { bounds: Bounds; markers: string[]; exploration: Exploration; y: number };

export default function MemoriesScreen({ onEdit }: { onEdit: (memory: Memory) => void }) {
  const { calendar, direction, t } = useLocale();
  const { theme } = useTheme();
  const reducedMotion = useReducedMotion();
  const openProfile = useProfileNavigation();
  const keyboardOpen = useKeyboardOpen();
  const markerControls = useRef<EntityMarkerControls>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const y = useRef(0);
  const restoreY = useRef<number | null>(null);
  const [compact, setCompact] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tab, setTab] = useState<Tab>('memories');
  const [draft, setDraft] = useState('');
  const [markers, setMarkers] = useState<string[]>([]);
  const [bounds, setBounds] = useState(allTime);
  const [returnPoint, setReturnPoint] = useState<ReturnPoint>();
  const [exploration, setExploration] = useState<Exploration>(() => ({ calendar, year: initialYear(calendar, allTime) }));
  if (exploration.calendar !== calendar) {
    setExploration({ calendar, year: initialYear(calendar, allTime) });
    setReturnPoint(undefined);
  }
  const { since, until } = bounds;
  const query = markersIn([...markers, draft].join(' ')).join(' ');
  const excluded = useMemo(() => extractEntities(query), [query]);
  const list = useMemoryList(
    useCallback((limit, offset, order) => getMemoryPage(query, since, until, limit, offset, order), [query, since, until]),
    useCallback(() => getMemoryTopEntities(query, since, until), [query, since, until]),
    150,
  );
  const [birthdays, setBirthdays] = useState<UpcomingBirthday[]>([]);
  const { setFailure } = list;
  useFocusEffect(useCallback(() => {
    let active = true;
    getBirthdayPeople()
      .then(people => {
        if (active) setBirthdays(getUpcomingBirthdays(people, new Date(), 7, calendar));
      })
      .catch(error => { if (active) setFailure(error); });
    return () => { active = false; };
  }, [calendar, setFailure]));

  function changeMarkers(next: string[]) {
    animateExpansion(reducedMotion);
    setMarkers(next);
    setExploration(current => ({ calendar, year: current.year }));
  }

  function confirm(text: string) {
    if (!text) return;
    changeMarkers(markersIn([...markers, text].join(' ')));
    setDraft('');
  }

  function applyDates(next: Bounds) {
    restoreY.current = null;
    setReturnPoint(undefined);
    setBounds(next);
    setExploration({ calendar, year: initialYear(calendar, next) });
    scroll.current?.scrollTo({ y: 0, animated: !reducedMotion });
  }

  function selectTab(next: Tab) {
    if (tab === next) return;
    Keyboard.dismiss();
    animateExpansion(reducedMotion);
    setTab(next);
    restoreY.current = null;
    if (next === 'analytics' && returnPoint) {
      setBounds(returnPoint.bounds);
      setMarkers(returnPoint.markers);
      setDraft('');
      setExploration(returnPoint.exploration);
      restoreY.current = returnPoint.y;
      setReturnPoint(undefined);
    }
  }

  function viewDay(position: ActivityPosition) {
    const active = markersIn(query);
    setReturnPoint({ bounds, markers: active, exploration: { ...exploration, restore: position }, y: y.current });
    Keyboard.dismiss();
    setMarkers(active);
    setDraft('');
    setBounds({ since: position.day, until: position.day });
    setTab('memories');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <Page keyboardAware scrollRef={scroll} scrollEventThrottle={32}
      header={<TimelineHeader compact={compact} bounds={bounds} onApply={applyDates} reducedMotion={reducedMotion} />}
      footer={focused && keyboardOpen ? (
        <View style={styles.dock}>
          <EntityMarkerDock onSelect={marker => markerControls.current?.insertMarker(marker)} />
        </View>
      ) : undefined}
      onScroll={event => {
        y.current = event.nativeEvent.contentOffset.y;
        if (compact ? y.current < 12 : y.current > 48) {
          animateExpansion(reducedMotion);
          setCompact(!compact);
        }
        if (tab === 'memories') void list.onScroll(event);
      }}>
      <EntityInput value={draft} label={t('timeline.filterBy')} markerControlsRef={markerControls}
        placeholder={markers.length ? t('timeline.addFilter') : t('editor.placeholder')}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={value => /\s$/u.test(value) ? confirm(value) : setDraft(value)}
        onSubmit={() => confirm(draft)}
        onClear={draft || markers.length ? () => { setDraft(''); changeMarkers([]); } : undefined} />
      {markers.length > 0 && (
        <View style={styles.filters}>
          {markers.map(marker => (
            <Pressable key={marker} accessibilityRole="button"
              accessibilityLabel={t('timeline.removeFilter', { marker })}
              onPress={() => changeMarkers(markers.filter(item => item !== marker))}
              style={[styles.chip, { backgroundColor: theme.surfaceRaised },
                theme.terminal && { borderRadius: 0, borderColor: theme.border, borderWidth: 1 }]}>
              <AppText accent contentDirection={textDirection(marker, direction)} style={styles.shrink}>{marker}</AppText>
              <ProfileIcon name="close" color={theme.muted} size={15} />
            </Pressable>
          ))}
        </View>
      )}
      <TopEntities tags={list.summary?.tags ?? []} mentions={list.summary?.mentions ?? []}
        onSelect={token => confirm(draft + ' ' + token)} />
      <TabBar items={['memories', 'analytics'] as const}
        labels={{ memories: t('tabs.memories'), analytics: t('tabs.analytics') }}
        selected={tab} onSelect={selectTab} swipeEnabled segmented />
      {tab === 'memories' ? (
        <View style={styles.list}>
          {returnPoint && (
            <Pressable accessibilityRole="button" onPress={() => selectTab('analytics')} style={styles.back}>
              <ProfileIcon name="back" color={theme.green} size={18} />
              <AppText bold accent>{t('timeline.back')}</AppText>
            </Pressable>
          )}
          {birthdays.length > 0 && <Birthdays birthdays={birthdays} openProfile={openProfile} />}
          {list.failure ? <AppText muted>{errorMessage(list.failure, t)}</AppText>
            : !list.memories.length ? <AppText muted>{t(list.loading ? 'timeline.loading' : 'timeline.noMatches')}</AppText>
            : (
              <View style={styles.countRow}>
                <AppText muted style={styles.shrink}>
                  {t(list.totalMemories === 1 ? 'timeline.single' : 'timeline.count', { count: list.totalMemories })}
                </AppText>
                {list.totalMemories > 1 && (
                  <Pressable accessibilityRole="button" onPress={list.toggleSortOrder}
                    accessibilityLabel={t(list.sortOrder === 'newest' ? 'memory.newestFirst' : 'memory.oldestFirst')}
                    style={({ pressed }) => [styles.sort, pressed && styles.pressed]}>
                    <AppText accent bold>{t(`timeline.${list.sortOrder}`)}</AppText>
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                      <Path d={list.sortOrder === 'newest' ? 'M12 3v18m-7-7 7 7 7-7' : 'M12 21V3m-7 7 7-7 7 7'}
                        stroke={theme.green} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  </Pressable>
                )}
              </View>
            )}
          {list.memories.map(memory => (
            <MemoryCard key={memory.id} memory={memory} excluded={excluded}
              onEdit={onEdit} onProfile={openProfile} reducedMotion={reducedMotion} />
          ))}
          {list.loadingMore && <AppText muted>{t('common.loadingMore')}</AppText>}
        </View>
      ) : (
        <MemoryAnalytics key={[query, since, until, calendar].join('|')} query={query} bounds={bounds}
          year={exploration.year} restore={exploration.restore} onYear={year => setExploration({ calendar, year })}
          onView={viewDay} reducedMotion={reducedMotion}
          waitForSummary={!!exploration.restore && !list.summary && !list.failure}
          onLayout={() => {
            if (restoreY.current === null) return;
            scroll.current?.scrollTo({ y: restoreY.current, animated: false });
            restoreY.current = null;
          }} />
      )}
    </Page>
  );
}

function Birthdays({ birthdays, openProfile }: {
  birthdays: UpcomingBirthday[];
  openProfile: (token: string) => void;
}) {
  const { theme } = useTheme();
  const { t, formatDate } = useLocale();
  return (
    <View style={[styles.birthdays, { backgroundColor: theme.green + '12' },
      theme.terminal && { borderRadius: 0, borderWidth: 1, borderColor: theme.border }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path d="M3 20v-8q0-2 2-2h14q2 0 2 2v8M2 20h20M3 14q3 4 6 0 3 4 6 0 3 4 6 0M7 10V6m5 4V6m5 4V6M7 3v.5M12 3v.5M17 3v.5"
          stroke={theme.green} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <View style={{ flex: 1 }}>
        {birthdays.map(({ person, date }) => (
          <Pressable key={person.id} accessibilityRole="button" onPress={() => openProfile('@' + person.mentionKey)}
            style={({ pressed }) => [styles.birthday, pressed && styles.pressed]}>
            <AppText>{t('timeline.birthday', {
              person: person.fullName.trim() || '@' + person.mentionKey,
              date: formatDate(date, { month: 'short', day: 'numeric' }),
            })}</AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  chip: { maxWidth: '100%', flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 11,
    paddingVertical: 7, borderRadius: 12 },
  dock: { alignSelf: 'center', width: '60%', maxWidth: 280, paddingVertical: 8, flexDirection: 'row' },
  shrink: { flexShrink: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  list: { gap: 10 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sort: { minHeight: 40, flexDirection: 'row', gap: 5, alignItems: 'center' },
  birthdays: { borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  birthday: { minHeight: 44, paddingVertical: 9, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
