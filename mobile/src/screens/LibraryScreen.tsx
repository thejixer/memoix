import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, PanResponder, Pressable, ScrollViewInstance, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { getAppSetting, setAppSetting, getAvatarUri, getPeopleListPage, getLibraryChips, LibrarySort, PersonListItem, LibraryChip } from '../database';
import { AppText, Page } from '../components/ui';
import SearchInput from '../components/SearchInput';
import TabBar from '../components/TabBar';
import { errorMessage, textDirection, useLocale } from '../locale';
import type { ProfileKind } from '../profile';
import { useTheme } from '../theme';
import { entityColor, placeColor } from '../entityColors';

const tabs = ['persons', 'tags', 'places'] as const;
type Tab = typeof tabs[number];
const sortKeys = { persons: 'library_people_sort', tags: 'library_tags_sort', places: 'library_places_sort' };
const searchLabels = { persons: 'library.searchPeople', tags: 'library.searchTags', places: 'library.searchPlaces' } as const;
const countLabels = { persons: 'library.peopleCount', tags: 'library.tagsCount', places: 'library.placesCount' } as const;
const emptyLabels = { persons: 'library.noPeople', tags: 'library.noTags', places: 'library.noPlaces' } as const;
const sorts: LibrarySort[] = ['most', 'least', 'az', 'za'];
const validSort = (value: string | null): LibrarySort => sorts.includes(value as LibrarySort) ? value as LibrarySort : 'most';

export default function LibraryScreen({ onOpenProfile }: {
  onOpenProfile: (kind: ProfileKind, id?: number) => void;
}) {
  const { t, formatNumber, direction } = useLocale();
  const { theme, themeName } = useTheme();
  const [tab, setTab] = useState<Tab>('persons');
  const [queries, setQueries] = useState({ persons: '', tags: '', places: '' });
  const [order, setOrder] = useState<Record<Tab, LibrarySort>>({ persons: 'most', tags: 'most', places: 'most' });
  const [ready, setReady] = useState(false);
  const [people, setPeople] = useState<PersonListItem[]>([]);
  const [chips, setChips] = useState<{ tags: LibraryChip[]; places: LibraryChip[] }>({ tags: [], places: [] });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadedTab, setLoadedTab] = useState<Tab | null>(null);
  const [more, setMore] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const [menu, setMenu] = useState(false);
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const lock = useRef(false);
  const scroll = useRef<ScrollViewInstance | null>(null);
  const positions = useRef<Record<Tab, number>>({ persons: 0, tags: 0, places: 0 });
  const pendingScroll = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.all(tabs.map(key => getAppSetting(sortKeys[key])))
      .then(([persons, tags, places]) => {
        if (active) setOrder({ persons: validSort(persons), tags: validSort(tags), places: validSort(places) });
      })
      .catch(() => {})
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useFocusEffect(useCallback(() => { setRevision(n => n + 1); }, []));
  const query = queries[tab];
  const sort = order[tab];
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const requests = generation;
    const token = ++requests.current;
    lock.current = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setMore(false);
      setFailure(null);
      const request = tab === 'persons'
        ? getPeopleListPage(query, Math.max(40, people.length), 0, sort).then(page => {
            if (active) { setPeople(page.items); setTotal(page.total); }
          })
        : getLibraryChips(tab, query, Math.max(80, chips[tab].length), 0, sort).then(page => {
            if (!active) return;
            setChips(current => ({ ...current, [tab]: page.items }));
            setTotal(page.total);
          });
      request.catch(error => { if (active) setFailure(error instanceof Error ? error : new Error(String(error))); })
        .finally(() => { if (active) { setLoading(false); setLoadedTab(tab); } });
    }, query ? 120 : 0);
    return () => { active = false; clearTimeout(timer); if (requests.current === token) requests.current++; };
    // Loaded lengths are used only to retain pages on returning from a profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tab, query, sort, revision]);

  const selectTab = useCallback((next: Tab) => {
    if (next === tab) return;
    setMenu(false);
    pendingScroll.current = true;
    setLoadedTab(null);
    setTab(next);
  }, [tab]);
  // The responder accesses state and refs only when a gesture is released.
  // eslint-disable-next-line react-hooks/refs
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dx) < 50) return;
      const next = tabs.indexOf(tab) + ((direction === 'rtl' ? g.dx > 0 : g.dx < 0) ? 1 : -1);
      if (next >= 0 && next < tabs.length) selectTab(tabs[next]);
    },
  });
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if (!pendingScroll.current) positions.current[tab] = Math.max(0, contentOffset.y);
    if (loadedTab !== tab || loading || lock.current) return;
    const size = tab === 'persons' ? people.length : chips[tab].length;
    if (size >= total || contentOffset.y + layoutMeasurement.height < contentSize.height - 240) return;
    lock.current = true;
    setMore(true);
    const token = generation.current;
    const request = tab === 'persons'
      ? getPeopleListPage(query, 40, size, sort).then(page => {
          if (token === generation.current) { setPeople(current => [...current, ...page.items]); setTotal(page.total); }
        })
      : getLibraryChips(tab, query, 80, size, sort).then(page => {
          if (token !== generation.current) return;
          setChips(current => ({ ...current, [tab]: [...current[tab], ...page.items] }));
          setTotal(page.total);
        });
    request.catch(error => { if (token === generation.current) setFailure(error); })
      .finally(() => { if (token === generation.current) { lock.current = false; setMore(false); } });
  }
  useEffect(() => {
    if (!pendingScroll.current || loading || loadedTab !== tab) return;
    const frame = requestAnimationFrame(() => {
      scroll.current?.scrollTo({ y: positions.current[tab], animated: false });
      pendingScroll.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [tab, loading, total, loadedTab]);

  async function chooseSort(value: LibrarySort) {
    const current = tab;
    setMenu(false);
    setOrder(previous => ({ ...previous, [current]: value }));
    positions.current[current] = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
    try {
      await setAppSetting(sortKeys[current], value);
    } catch (error) { setFailure(error instanceof Error ? error : new Error(String(error))); }
  }
  const sortLabel = (value: LibrarySort) => {
    if (value === 'az') return t('library.sort.az');
    if (value === 'za') return t('library.sort.za');
    if (value === 'most') return t(tab === 'persons' ? 'library.sort.mostPeople' : 'library.sort.mostTags');
    return t(tab === 'persons' ? 'library.sort.leastPeople' : 'library.sort.leastTags');
  };
  const isSearching = Boolean(query.trim());
  const add = tab === 'places' ? undefined : () => onOpenProfile(tab === 'persons' ? 'person' : 'tag');
  const addLabel = t(tab === 'persons' ? 'library.addPerson' : 'library.addTag');
  const count = tab === 'persons' ? people.length : chips[tab].length;
  const countLabel = tab === 'places' && total === 1 ? 'library.onePlace' : countLabels[tab];
  return (
    <Page onScroll={onScroll} scrollRef={scroll} scrollEventThrottle={32} stickyHeaderIndices={[1]} keyboardAware>
      <View style={styles.header}>
        <AppText bold style={styles.title}>{t('tabs.library')}</AppText>
        {add && <Pressable accessibilityRole="button" onPress={add}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <AppText accent bold>{addLabel}</AppText>
        </Pressable>}
      </View>
      <View style={[styles.controls, { backgroundColor: theme.background }]}>
        <TabBar items={tabs} labels={{ persons: t('tabs.people'), tags: t('tabs.tags'), places: t('library.places') }}
          selected={tab} onSelect={selectTab} swipeEnabled segmented animated />
        <View style={styles.search}>
          <SearchInput
            placeholder={t(searchLabels[tab])}
            value={query}
            onChangeText={value => {
              positions.current[tab] = 0;
              setQueries(previous => ({ ...previous, [tab]: value }));
            }}
            onClear={query ? () => setQueries(previous => ({ ...previous, [tab]: '' })) : undefined}
          />
        </View>
      </View>
      <View {...pan.panHandlers} style={styles.body}>
        <View style={styles.summary}>
          <AppText muted>{loadedTab === tab ? t(countLabel, { count: formatNumber(total) }) : ''}</AppText>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: menu }} onPress={() => setMenu(!menu)} style={styles.action}>
            <AppText accent>{sortLabel(sort)} ↓</AppText>
          </Pressable>
        </View>
        {menu && <Pressable accessibilityLabel={t('common.close')} onPress={() => setMenu(false)} style={styles.backdrop} />}
        {menu && <View style={[styles.menu, { backgroundColor: theme.surface, borderColor: theme.border }, theme.terminal && styles.square]}>
          {sorts.map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === sort }}
            onPress={() => void chooseSort(option)} style={styles.menuItem}>
            <AppText accent={option === sort}>{option === sort ? '✓ ' : '   '}{sortLabel(option)}</AppText>
          </Pressable>)}
        </View>}
        {failure && <AppText>{errorMessage(failure, t)}</AppText>}
        {(loading || loadedTab !== tab) && count === 0 ? <AppText muted>{t('common.wait')}</AppText> :
          count === 0 ? <Empty icon={isSearching ? '⌕' : tab === 'persons' ? '♙' : tab === 'places' ? '⌖' : '#'}
            title={t(isSearching ? 'library.noResults' : emptyLabels[tab])}
            message={t(isSearching ? 'library.trySearch' : tab === 'places' ? 'library.placeHint' : 'library.emptyHint')}
            action={isSearching ? undefined : add} actionLabel={addLabel} /> :
          tab === 'persons' ? people.map(({ person, count }) => {
            const name = person.fullName.trim() || '@' + person.mentionKey;
            const initials = (person.fullName.trim() || person.mentionKey).split(/\s+/).slice(0, 2).map(s => Array.from(s)[0] ?? '').join('').toLocaleUpperCase();
            const color = entityColor(themeName, 'person', person.id);
            return <Pressable key={person.id} accessibilityRole="button" onPress={() => onOpenProfile('person', person.id)}
              style={({ pressed }) => [styles.person, { borderBottomColor: theme.border }, pressed && { backgroundColor: theme.surface }]}>
              {person.avatarPath ? <Image source={{ uri: getAvatarUri(person.avatarPath) }} style={styles.avatar} /> :
                <View style={[styles.avatar, styles.center, { backgroundColor: color + '20' }, theme.terminal && styles.square]}>
                  <AppText bold style={{ color }}>{initials}</AppText>
                </View>}
              <View style={styles.personInfo}>
                <AppText bold numberOfLines={1}>{name}</AppText>
                {!!person.fullName.trim() && <AppText muted numberOfLines={1}>@{person.mentionKey}</AppText>}
              </View>
              <View style={styles.count}>
                <AppText>{formatNumber(count)}</AppText>
                <AppText muted style={styles.small}>{t('library.memories')}</AppText>
              </View>
            </Pressable>;
          }) : <View style={styles.chips}>{chips[tab].map(({ id, name, displayName, memory_count }) => {
            const place = tab === 'places';
            const color = place ? placeColor(themeName, name) : entityColor(themeName, 'tag', id);
            const label = place ? displayName || '&' + name : '#' + name;
            return <Pressable key={id} accessibilityRole="button" onPress={() => onOpenProfile(place ? 'place' : 'tag', id)}
              style={({ pressed }) => [styles.chip, { backgroundColor: color + '1A' },
                theme.terminal && { borderRadius: 0, borderWidth: 1, borderColor: color }, pressed && styles.pressed]}>
              <AppText numberOfLines={1} contentDirection={textDirection(label, direction)}
                style={{ color, fontSize: 14, flexShrink: 1 }}>{label}</AppText>
              <AppText muted style={styles.small}>{formatNumber(memory_count)}</AppText>
            </Pressable>;
          })}</View>}
        {more && <AppText muted>{t('common.loadingMore')}</AppText>}
      </View>
    </Page>
  );
}

function Empty({ icon, title, message, action, actionLabel }: {
  icon: string; title: string; message: string; action?: () => void; actionLabel?: string;
}) {
  return <View style={styles.empty}>
    <EmptyIcon icon={icon} />
    <AppText bold>{title}</AppText>
    <AppText muted style={{ textAlign: 'center' }}>{message}</AppText>
    {action && <Pressable accessibilityRole="button" onPress={action} style={styles.action}><AppText accent bold>{actionLabel}</AppText></Pressable>}
  </View>;
}

function EmptyIcon({ icon }: { icon: string }) {
  const { theme } = useTheme();
  return <Svg width={36} height={36} viewBox="0 0 24 24" fill="none" stroke={theme.green} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
    {icon === '⌖' ? <><Path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z" /><Circle cx={12} cy={10} r={2.5} /></> :
      icon === '⌕' ? <><Circle cx={10} cy={10} r={6} /><Path d="m15 15 6 6" /></> :
      icon === '#' ? <Path d="M10 3 6 21M18 3l-4 18M4 9h17M3 15h17" /> :
      <><Circle cx={12} cy={7} r={4} /><Path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>}
  </Svg>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.5, flexShrink: 1 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  pressed: { opacity: 0.65 },
  controls: { paddingTop: 6, paddingBottom: 2, zIndex: 2 },
  // The sticky header moves the controls' styles to its wrapper, so space the field directly.
  search: { marginTop: 12 },
  body: { gap: 4, paddingBottom: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  menu: { position: 'absolute', top: 46, end: 0, zIndex: 4, borderWidth: 1, borderRadius: 12, padding: 6, elevation: 5 },
  square: { borderRadius: 0 },
  backdrop: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 3 },
  menuItem: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  center: { alignItems: 'center', justifyContent: 'center' },
  personInfo: { flex: 1, gap: 2 },
  count: { alignItems: 'flex-end' },
  small: { fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 18 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 64, paddingHorizontal: 20 },
});
