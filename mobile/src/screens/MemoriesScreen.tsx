import { errorMessage, timestampOptions, useLocale } from '../locale';
import { calendarParts, lastYear, yearRange } from '../calendar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import {
	getUpcomingBirthdays,
	Memory,
	GapStats,
	EntityUsage,
} from '../domain';
import { useTheme } from '../theme';
import {
	getBirthdayPeople,
	getEntitySuggestions,
	getMemoryAnalytics,
	getMemoryPage,
	getMemoryTopEntities,
} from '../database';
import ActivityHeatmap from '../components/ActivityHeatmap';
import EntityInput from '../components/EntityInput';
import MemoryCard from '../components/MemoryCard';
import MemorySortToggle from '../components/MemorySortToggle';
import TopEntities from '../components/TopEntities';
import TabBar from '../components/TabBar';
import { AppText, Button, Card, DateFilterField, KPICard, Page } from '../components/ui';

type Props = {
	onEdit: (memory: Memory) => void;
};

const MEMORY_BATCH_SIZE = 40;
const SCROLL_LOAD_THRESHOLD = 240;
const emptyStats: GapStats = {
	count: 0,
	firstDate: null,
	lastDate: null,
	mean: 0,
	median: 0,
	standardDeviation: 0,
	minimum: 0,
	maximum: 0,
};

export default function MemoriesScreen({
	onEdit,
}: Props) {
	const { calendar, direction, formatDate, formatNumber, t } = useLocale();
	const formatYear = (year: number) => formatNumber(year, { useGrouping: false });
	const days = (value: number) => t(value < 1 ? 'timeline.hours' : 'timeline.days', {
		value: formatNumber(value < 1 ? value * 24 : value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
	});
	const { theme, weekStartsOn } = useTheme();
	const [tab, setTab] = useState<'memories' | 'analytics'>('memories');
	const [query, setQuery] = useState('');
	const [since, setSince] = useState('');
	const [until, setUntil] = useState('');
	const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
	const [heatmap, setHeatmap] = useState(() => ({ calendar, year: calendarParts(calendar, new Date()).year }));
	if (heatmap.calendar !== calendar) {
		setHeatmap({ calendar, year: calendarParts(calendar, new Date()).year });
	}
	const heatmapYear = heatmap.year;
	const range = useMemo(() => yearRange(heatmap.calendar, heatmapYear), [heatmap.calendar, heatmapYear]);
	const showYear = (year: number) => setHeatmap({ calendar, year });
	const [memories, setMemories] = useState<Memory[]>([]);
	const [totalMemories, setTotalMemories] = useState(0);
	const [stats, setStats] = useState<GapStats>(emptyStats);
	const [topTags, setTopTags] = useState<EntityUsage[]>([]);
	const [topMentions, setTopMentions] = useState<EntityUsage[]>([]);
	const [activityCounts, setActivityCounts] = useState<Record<string, number>>({});
	const [upcomingBirthdays, setUpcomingBirthdays] = useState<
		ReturnType<typeof getUpcomingBirthdays>
	>([]);
	const [loading, setLoading] = useState(true);
	const [analyticsLoading, setAnalyticsLoading] = useState(false);
	const [failure, setFailure] = useState<Error | null>(null);
	const [loadingMore, setLoadingMore] = useState(false);
	const loadMoreLock = useRef(false);
	const requestGeneration = useRef(0);
	const toggleSortOrder = () => {
		requestGeneration.current += 1;
		loadMoreLock.current = false;
		setLoadingMore(false);
		setSortOrder(order => order === 'newest' ? 'oldest' : 'newest');
	};

	useFocusEffect(
		useCallback(() => {
			let active = true;
			const generation = ++requestGeneration.current;
			setLoading(true);
			setLoadingMore(false);
			setFailure(null);
			setMemories([]);
			setTotalMemories(0);
			const timer = setTimeout(() => {
				Promise.all([
					getMemoryPage(query, since, until, MEMORY_BATCH_SIZE, 0, sortOrder),
					getMemoryTopEntities(query, since, until),
				])
					.then(([page, topEntities]) => {
						if (!active) return;
						setMemories(page.items);
						setTotalMemories(page.total);
						setTopTags(topEntities.tags);
						setTopMentions(topEntities.mentions);
					})
					.catch(error => {
						if (active) {
							setFailure(error instanceof Error ? error : new Error(String(error)));
						}
					})
					.finally(() => {
						if (active) setLoading(false);
					});
			}, 150);
			return () => {
				active = false;
				if (requestGeneration.current === generation) {
					requestGeneration.current += 1;
				}
				clearTimeout(timer);
				loadMoreLock.current = false;
			};
		}, [query, since, sortOrder, until]),
	);

	useFocusEffect(
		useCallback(() => {
			let active = true;
			getBirthdayPeople()
				.then(birthdayPeople => {
					if (active) setUpcomingBirthdays(getUpcomingBirthdays(birthdayPeople, new Date(), 7, calendar));
				})
				.catch(error => {
					if (active) {
						setFailure(error instanceof Error ? error : new Error(String(error)));
					}
				});
			return () => {
				active = false;
			};
		}, [calendar]),
	);

	useFocusEffect(
		useCallback(() => {
			if (tab !== 'analytics') return;
			let active = true;
			setAnalyticsLoading(true);
			const timer = setTimeout(() => {
				getMemoryAnalytics(query, since, until, range)
					.then(analytics => {
						if (!active) return;
						setStats(analytics.stats);
						setActivityCounts(analytics.activityCounts);
					})
					.catch(error => {
						if (active) {
							setFailure(error instanceof Error ? error : new Error(String(error)));
						}
					})
					.finally(() => {
						if (active) setAnalyticsLoading(false);
					});
			}, 150);
			return () => {
				active = false;
				clearTimeout(timer);
			};
		}, [range, query, since, tab, until]),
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
			loading ||
			loadingMore ||
			loadMoreLock.current ||
			memories.length >= totalMemories
		) return;
		const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
		if (
			contentOffset.y + layoutMeasurement.height >=
			contentSize.height - SCROLL_LOAD_THRESHOLD
		) {
			loadMoreLock.current = true;
			setLoadingMore(true);
			const generation = requestGeneration.current;
			getMemoryPage(query, since, until, MEMORY_BATCH_SIZE, memories.length, sortOrder)
				.then(page => {
					if (requestGeneration.current !== generation) return;
					setMemories(current => [...current, ...page.items]);
					setTotalMemories(page.total);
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

	const addEntityFilter = (token: string) => {
		const nextQuery = `${query.trim()} ${token} `.trimStart();
		setQuery(nextQuery);
	};

	return (
		<View style={styles.screen}>
			<Page style={styles.page} onScroll={onScroll}>
				<View style={styles.titleRow}>
					<AppText bold accent style={styles.title}>
						{t('timeline.title')}
					</AppText>
					<View style={styles.dateRow}>
						<View style={styles.dateFilters}>
							<DateFilterField
								weekStartsOn={weekStartsOn}
								label={t('common.since')}
								value={since}
								onChange={setSince}
								compact
								small
								clearInside
								showYear
							/>
							<DateFilterField
								weekStartsOn={weekStartsOn}
								label={t('common.until')}
								value={until}
								onChange={setUntil}
								compact
								small
								clearInside
								showYear
							/>
							<MemorySortToggle
								order={sortOrder}
								onToggle={toggleSortOrder}
							/>
						</View>
					</View>
				</View>

				<View style={styles.filterRow}>
					<View style={styles.search}>
						<EntityInput
							label={t('timeline.filterBy')}
							floatingLabel
							value={query}
							onChangeText={setQuery}
							loadSuggestions={getEntitySuggestions}
						/>
					</View>
					<Button
						title={t('common.clear')}
						secondary
						onPress={() => {
							setQuery('');
							setSince('');
							setUntil('');
						}}
						style={styles.clearButton}
					/>
				</View>
				<TopEntities
					tags={topTags}
					mentions={topMentions}
					onSelect={addEntityFilter}
				/>

				{/* Enhanced Birthday Alert Announcement */}
				{upcomingBirthdays.length > 0 && (
					<View
						style={[
							styles.birthdayCard,
							theme.terminal && styles.terminalSquare,
							{ backgroundColor: `${theme.green}15`, borderColor: theme.green },
						]}
					>
						<Svg width={18} height={18} viewBox="0 0 24 24" fill={theme.green}>
							<Path d="M12 6c1.11 0 2-.9 2-2 0-.38-.1-.73-.29-1.03L12 0l-1.71 2.97c-.19.3-.29.65-.29 1.03 0 1.1.9 2 2 2zm4.6 9.99l.25-.49H7.15l.25.49c.87 1.74 2.65 2.87 4.6 2.87s3.73-1.13 4.6-2.87zm-1.89-6.99c-.77-.92-1.92-1.5-3.21-1.5s-2.44.58-3.21 1.5H7.15c.67.76 1.48 1.37 2.4 1.78l-.34.68-.02.04c-.39.78-.63 1.63-.69 2.5h7c-.06-.87-.3-1.72-.69-2.5l-.36-.72c.92-.41 1.73-1.02 2.4-1.78h-1.13z" />
						</Svg>
						<View style={styles.birthdayTextGroup}>
							{upcomingBirthdays.map(({ person, date }) => (
								<AppText key={person.id} style={styles.birthdayItem}>
									{t('timeline.birthday', {
										person: person.fullName.trim() || `@${person.mentionKey}`,
										date: formatDate(date, { month: 'short', day: 'numeric' }),
									})}
								</AppText>
							))}
						</View>
					</View>
				)}

				<TabBar items={['memories', 'analytics'] as const} labels={{ memories: t('tabs.memories'), analytics: t('tabs.analytics') }} selected={tab} onSelect={setTab} swipeEnabled />
				{tab === 'memories' ? (
					<View style={styles.list}>
						{failure ? (
							<Card><AppText muted>{errorMessage(failure, t)}</AppText></Card>
						) : memories.length === 0 && loading ? (
							<Card><AppText muted>{t('timeline.loading')}</AppText></Card>
						) : totalMemories === 0 ? (
							<Card>
								<AppText muted>{t('timeline.noMatches')}</AppText>
							</Card>
						) : (
							memories.map(memory => (
								<Pressable key={memory.id} onPress={() => onEdit(memory)}>
									<MemoryCard memory={memory} />
								</Pressable>
							))
						)}
						{loadingMore ? <AppText muted>{t('common.loadingMore')}</AppText> : null}
					</View>
				) : (
					<View style={styles.analytics}>
						{failure ? <Card><AppText>{errorMessage(failure, t)}</AppText></Card> : null}
						{analyticsLoading ? <AppText muted>{t('timeline.updatingAnalytics')}</AppText> : null}
						<Card>
							<View style={styles.heatmapHeader}>
								<AppText bold accent>
									{t('timeline.activity')}
								</AppText>
								<View style={styles.yearNavigation}>
									<Pressable
										accessibilityRole="button"
										accessibilityLabel={t('timeline.showYear', { year: formatYear(heatmapYear - 1) })}
										disabled={heatmapYear <= 1}
										onPress={() => showYear(heatmapYear - 1)}
										hitSlop={8}
									>
										<HeatmapYearArrow previous rtl={direction === 'rtl'} />
									</Pressable>
									<Pressable
										accessibilityRole="button"
										accessibilityLabel={t('timeline.showNextYear', { year: formatYear(heatmapYear) })}
										disabled={heatmapYear >= lastYear[calendar]}
										onPress={() => showYear(heatmapYear + 1)}
										hitSlop={8}
									>
										<AppText bold accent style={styles.yearLabel}>
											{formatYear(heatmapYear)}
										</AppText>
									</Pressable>
									<Pressable
										accessibilityRole="button"
										accessibilityLabel={t('timeline.showYear', { year: formatYear(heatmapYear + 1) })}
										disabled={heatmapYear >= lastYear[calendar]}
										onPress={() => showYear(heatmapYear + 1)}
										hitSlop={8}
									>
										<HeatmapYearArrow rtl={direction === 'rtl'} />
									</Pressable>
								</View>
							</View>
							<ActivityHeatmap counts={activityCounts} range={range} weekStartsOn={weekStartsOn} />
							<AppText muted style={styles.hint}>
								{t(stats.count === 1 ? 'timeline.oneMatch' : 'timeline.matchCount', { count: stats.count })}
							</AppText>
						</Card>
						<View style={styles.statsGrid}>
							<KPICard label={t('common.total')} value={formatNumber(stats.count)} />
							<KPICard label={t('timeline.meanGap')} value={days(stats.mean)} />
							<KPICard label={t('timeline.medianGap')} value={days(stats.median)} />
							<KPICard label={t('common.standardDeviation')} value={days(stats.standardDeviation)} />
							<KPICard label={t('timeline.minGap')} value={days(stats.minimum)} />
							<KPICard label={t('timeline.maxGap')} value={days(stats.maximum)} />
						</View>
						<View style={styles.statsGrid}>
							<KPICard label={t('timeline.firstMemory')} value={stats.firstDate ? formatDate(new Date(stats.firstDate), timestampOptions) : '—'} />
							<KPICard label={t('timeline.lastMemory')} value={stats.lastDate ? formatDate(new Date(stats.lastDate), timestampOptions) : '—'} />
						</View>
					</View>
				)}
			</Page>
		</View>
	);
}

function HeatmapYearArrow({ previous = false, rtl }: { previous?: boolean; rtl: boolean }) {
	const { theme } = useTheme();
	if (!rtl) return <AppText accent style={styles.yearArrow}>{previous ? '‹' : '›'}</AppText>;

	// Draw the arrows so bidirectional text rendering cannot mirror them.
	return (
		<Svg width={16} height={28} viewBox="0 0 16 28" accessible={false}>
			<Path d={previous ? 'M5 7 L11 14 L5 21' : 'M11 7 L5 14 L11 21'} stroke={theme.green} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
		</Svg>
	);
}

const styles = StyleSheet.create({
	terminalSquare: { borderRadius: 0 },
	screen: { flex: 1 },
	page: { paddingBottom: 16, gap: 14 },
	titleRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 12,
	},
	title: { fontSize: 19, letterSpacing: 1.5 },
	hint: { fontSize: 10 },
	filterRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
	search: { flex: 1, zIndex: 2, overflow: 'visible' },
	clearButton: { minHeight: 46, paddingHorizontal: 10 },
	dateRow: {
		flex: 1,
		minWidth: 0,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'flex-end',
	},
	dateFilters: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
	birthdayCard: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 12,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1,
	},
	birthdayTextGroup: {
		flex: 1,
		gap: 2,
	},
	birthdayItem: {
		fontSize: 12,
		lineHeight: 18,
	},
	heatmapHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	yearNavigation: { flexDirection: 'row', alignItems: 'center', gap: 14 },
	yearArrow: { fontSize: 24, lineHeight: 28 },
	yearLabel: { fontSize: 14, minWidth: 42, textAlign: 'center' },
	list: { gap: 10 },
	analytics: { gap: 10 },
	statsGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 10 },
});
