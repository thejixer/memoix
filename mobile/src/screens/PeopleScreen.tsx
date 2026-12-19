import { errorMessage, useLocale } from '../locale';
import { useCallback, useRef, useState } from 'react';
import {
	Image,
	NativeScrollEvent,
	NativeSyntheticEvent,
	Pressable,
	StyleSheet,
	View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { PersonListItem, TagListItem, getAvatarUri, getPeopleListPage, getTagsListPage } from '../database';
import { Person, Tag } from '../domain';
import { AppText, Button, Card, FloatingTextField, Page } from '../components/ui';
import { useTheme } from '../theme';
import TabBar from '../components/TabBar';

const LIST_BATCH_SIZE = 40;
const TAG_BATCH_SIZE = LIST_BATCH_SIZE * 2;
const SCROLL_LOAD_THRESHOLD = 240;

export default function PeopleScreen({
	onOpenPerson,
	onOpenTag,
}: {
	onOpenPerson: (person: Person | null) => void;
	onOpenTag: (tag: Tag | null) => void;
}) {
  const { t } = useLocale();
	const { theme } = useTheme();
	const [tab, setTab] = useState<'persons' | 'tags'>('persons');
	const [personQuery, setPersonQuery] = useState('');
	const [tagQuery, setTagQuery] = useState('');
	const [people, setPeople] = useState<PersonListItem[]>([]);
	const [tags, setTags] = useState<TagListItem[]>([]);
	const [totalItems, setTotalItems] = useState(0);
	const [loading, setLoading] = useState(true);
	const [loadingMore, setLoadingMore] = useState(false);
	const [failure, setFailure] = useState<Error | null>(null);
	const loadMoreLock = useRef(false);
	const requestGeneration = useRef(0);

	useFocusEffect(
		useCallback(() => {
			let active = true;
			const generation = ++requestGeneration.current;
			setLoading(true);
			setLoadingMore(false);
			setFailure(null);
			setTotalItems(0);
			if (tab === 'persons') setPeople([]);
			else setTags([]);
			loadMoreLock.current = false;
			const timer = setTimeout(() => {
				const request = tab === 'persons'
					? getPeopleListPage(personQuery, LIST_BATCH_SIZE, 0).then(page => {
						if (!active) return;
						setPeople(page.items);
						setTotalItems(page.total);
					})
					: getTagsListPage(tagQuery, TAG_BATCH_SIZE, 0).then(page => {
						if (!active) return;
						setTags(page.items);
						setTotalItems(page.total);
					});
				request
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
		}, [personQuery, tab, tagQuery]),
	);

	const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
		const currentItems = tab === 'persons' ? people : tags;
		const batchSize = tab === 'persons' ? LIST_BATCH_SIZE : TAG_BATCH_SIZE;
		if (
			loading ||
			loadingMore ||
			loadMoreLock.current ||
			currentItems.length >= totalItems
		) return;
		const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
		if (
			contentOffset.y + layoutMeasurement.height >=
			contentSize.height - SCROLL_LOAD_THRESHOLD
		) {
			loadMoreLock.current = true;
			setLoadingMore(true);
			const generation = requestGeneration.current;
			const request = tab === 'persons'
				? getPeopleListPage(personQuery, batchSize, currentItems.length).then(page => {
					if (requestGeneration.current !== generation) return;
					setPeople(current => [...current, ...page.items]);
					setTotalItems(page.total);
				})
				: getTagsListPage(tagQuery, batchSize, currentItems.length).then(page => {
					if (requestGeneration.current !== generation) return;
					setTags(current => [...current, ...page.items]);
					setTotalItems(page.total);
				});
			request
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

	return (
		<Page onScroll={onScroll}>
			<View style={styles.header}>
				<AppText bold accent style={styles.title}>
					{t('people.title')}
				</AppText>
			</View>
			<TabBar items={['persons', 'tags'] as const} labels={{ persons: t('tabs.people'), tags: t('tabs.tags') }} selected={tab} onSelect={setTab} swipeEnabled />
			{failure ? <Card><AppText>{errorMessage(failure, t)}</AppText></Card> : null}
			{tab === 'persons' ? (
				<>
					<View style={styles.sectionHeader}>
						<View style={styles.searchField}>
							<FloatingTextField
								label={t('people.findPerson')}
								value={personQuery}
								onChangeText={setPersonQuery}
								icon={<SearchIcon />}
							/>
						</View>
						<Button
							title={t('common.add')}
							onPress={() => onOpenPerson(null)}
							style={styles.addButton}
						/>
					</View>
					{people.length ? (
						people.map(({ person, count }) => (
							<Pressable key={person.id} onPress={() => onOpenPerson(person)}>
								<Card style={styles.personCard}>
									{person.avatarPath ? (
										<Image
											source={{ uri: getAvatarUri(person.avatarPath) }}
											style={styles.listAvatar}
										/>
									) : (
										<View
											style={[
												styles.listAvatar,
												styles.avatarEmpty,
												{
													backgroundColor: theme.surfaceRaised,
													borderColor: theme.green,
												},
											]}
										>
											<AppText accent>
												{(person.fullName.trim() || person.mentionKey)
													.slice(0, 1)
													.toUpperCase()}
											</AppText>
										</View>
									)}
									<View style={styles.personInfo}>
										{person.fullName.trim() ? (
											<AppText bold>{person.fullName}</AppText>
										) : null}
										<AppText muted>
											@{person.mentionKey}
											{person.fullName.trim() ? '' : ` · ${t('person.handleSuffix')}`}
										</AppText>
										{person.description ? (
											<AppText muted numberOfLines={1}>
												{person.description}
											</AppText>
										) : null}
									</View>
									<AppText muted>{count}</AppText>
								</Card>
							</Pressable>
						))
					) : (
						<Card>
							<AppText muted>
								{loading
									? t('people.loading')
									: t('people.empty')}
							</AppText>
						</Card>
					)}
				</>
			) : (
				<>
					<View style={styles.sectionHeader}>
						<View style={styles.searchField}>
							<FloatingTextField
								label={t('people.findTag')}
								value={tagQuery}
								onChangeText={setTagQuery}
								icon={<SearchIcon />}
							/>
						</View>
						<Button
							title={t('common.add')}
							onPress={() => onOpenTag(null)}
							style={styles.addButton}
						/>
					</View>
					{tags.length ? (
						<View style={styles.tagGrid}>
							{tags.map(({ tag, count }) => (
								<Pressable
									accessibilityRole="button"
									key={tag.id}
									onPress={() => onOpenTag(tag)}
									style={[styles.tagChip, theme.terminal && styles.terminalSquare]}
								>
									<AppText bold accent numberOfLines={1}>
										#{tag.name}
									</AppText>
									<AppText muted>{count}</AppText>
								</Pressable>
							))}
						</View>
					) : (
						<Card>
							<AppText muted>
								{loading
									? t('people.loadingTags')
									: t('people.noTags')}
							</AppText>
						</Card>
					)}
				</>
			)}
			{loadingMore ? <AppText muted>{t('common.loadingMore')}</AppText> : null}
		</Page>
	);
}

function SearchIcon() {
	const { theme } = useTheme();
	return (
		<Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
			<Circle cx={10.8} cy={10.8} r={6.3} stroke={theme.muted} strokeWidth={2} />
			<Path d="m15.5 15.5 5 5" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />
		</Svg>
	);
}

const styles = StyleSheet.create({
	terminalSquare: { borderRadius: 0 },
	header: { flexDirection: 'row', alignItems: 'center' },
	title: { fontSize: 19, letterSpacing: 1.5 },
	sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
	searchField: { flex: 1 },
	addButton: { minHeight: 54, paddingHorizontal: 10 },
	personCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	personInfo: { flex: 1, gap: 2 },
	listAvatar: { height: 48, width: 48, borderRadius: 24 },
	avatarEmpty: {
		borderWidth: 1,
		alignItems: 'center',
		justifyContent: 'center',
	},
	tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	tagChip: {
		maxWidth: '100%',
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		borderWidth: 1,
		borderRadius: 16,
		paddingHorizontal: 10,
		paddingVertical: 6,
	},
});
