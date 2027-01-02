import { errorMessage, languages, Message, supportedLanguages, useLocale, weekdayDate } from '../locale';
import { calendars } from '../calendar';
import { ReactNode, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import HealthSettings from '../components/HealthSettings';
import { notifyHealthPreferencesChanged, reconcileHealthSchedule, withHealthSyncPaused } from '../healthSync';
import {
	Alert,
	Linking,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Switch,
	View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
	confirmRestore,
	exportBackup,
	restoreBackup,
	selectBackupDirectory,
	getHighlightPalette,
	setHighlightPalette as persistHighlightPalette,
} from '../database';
import { AppText, Button, Page } from '../components/ui';
import { ThemeName, themeNames, themes, useTheme } from '../theme';
import { useAppLock } from '../AppLockProvider';
import { createReadableColorChoices, DEFAULT_HIGHLIGHT_COLORS } from '../textHighlights';

export default function SettingsScreen() {
	const { formatDate, language, calendar, setCalendar, reloadLocale, setLanguage, t } = useLocale();
	const weekDays = Array.from({ length: 7 }, (_, day) => formatDate(weekdayDate(day), { weekday: 'long' }));
	const [busy, setBusy] = useState(false);
	const [highlightPalette, setHighlightPalette] = useState<string[]>(DEFAULT_HIGHLIGHT_COLORS);
	const [colorPickerOpen, setColorPickerOpen] = useState(false);
	const [expandedSection, setExpandedSection] = useState<SectionName | null>('preferences');
	const { theme, themeName, setTheme, weekStartsOn, setWeekStartsOn, highlightsEnabled, setHighlightsEnabled } = useTheme();
	const {
		enabled: appLockEnabled,
		deviceAuthenticationAvailable,
		busy: appLockBusy,
		enable: enableAppLock,
		disable: disableAppLock,
	} = useAppLock();

	useEffect(() => {
		let active = true;
		getHighlightPalette()
			.then(palette => {
				if (active) setHighlightPalette(palette);
			})
			.catch(error => Alert.alert(t('settings.loadColorsFailed'), errorMessage(error, t)));
		return () => {
			active = false;
		};
	}, [t]);

	const updateHighlightPalette = async (nextPalette: string[]) => {
		try {
			await persistHighlightPalette(nextPalette);
			setHighlightPalette(nextPalette);
		} catch (error) {
			Alert.alert(t('settings.saveColorsFailed'), errorMessage(error, t));
		}
	};

	const savePreference = async (save: () => Promise<void>, failure: Message) => {
		if (busy) return;
		setBusy(true);
		try {
			await save();
		} catch (error) {
			Alert.alert(t(failure), errorMessage(error, t));
		} finally {
			setBusy(false);
		}
	};

	const chooseTheme = async (nextTheme: ThemeName) => {
		try {
			await setTheme(nextTheme);
		} catch (error) {
			Alert.alert(
				t('settings.saveThemeFailed'),
				errorMessage(error, t),
			);
		}
	};

	const exportFile = async () => {
		setBusy(true);
		try {
			await exportBackup(t('backup.shareTitle'));
		} catch (error) {
			Alert.alert(
				t('backup.failed'),
				errorMessage(error, t),
			);
		} finally {
			setBusy(false);
		}
	};

	const changeBackupFolder = async () => {
		setBusy(true);
		try {
			const selected = await selectBackupDirectory();
			if (selected) {
				Alert.alert(
					t('backup.folderSaved'),
					t('backup.futureFolder'),
				);
			}
		} catch (error) {
			Alert.alert(
				t('backup.folderFailed'),
				errorMessage(error, t),
			);
		} finally {
			setBusy(false);
		}
	};

	const importFile = async () => {
		if (!(await confirmRestore(t))) return;
		setBusy(true);
		try {
			const restored = await withHealthSyncPaused(restoreBackup);
			if (restored) {
				notifyHealthPreferencesChanged();
				await reconcileHealthSchedule().catch(() => undefined);
				const { t: restoredText } = await reloadLocale();
				setHighlightPalette(await getHighlightPalette());
				Alert.alert(
					restoredText('backup.restored'),
					restoredText('backup.dataReplaced'),
				);
			}
		} catch (error) {
			Alert.alert(
				t('backup.restoreFailed'),
				errorMessage(error, t),
			);
		} finally {
			setBusy(false);
		}
	};

	const openFeedbackEmail = async () => {
		try {
			await Linking.openURL('mailto:aliasqar.aqchelou@gmail.com');
		} catch (error) {
			Alert.alert(
				t('about.emailFailed'),
				errorMessage(error, t),
			);
		}
	};

	const toggleAppLock = async (nextEnabled: boolean) => {
		try {
			if (nextEnabled) await enableAppLock();
			else await disableAppLock();
		} catch (error) {
			Alert.alert(
				nextEnabled ? t('settings.enableLockFailed') : t('settings.disableLockFailed'),
				errorMessage(error, t),
			);
		}
	};

	const toggleSection = (section: SectionName) => {
		setExpandedSection(current => (current === section ? null : section));
	};

	const version = t('about.version', { version: Constants.expoConfig?.version ?? '—' });
	const sectionProps = { expandedSection, toggleSection };
	const square = theme.terminal && styles.square;
	const action = [styles.action, square];
	const primary = [action, { backgroundColor: theme.green + '20', borderWidth: 0 }];

	return (
		<Page style={styles.page}>
			<AppText bold style={styles.title}>{t('common.settings')}</AppText>
			<Section {...sectionProps} name="preferences" title={t('common.preferences')}
				summary={[t(themeLabels[themeName]), languages[language].name, t(`calendar.${calendar}`)].join(' · ')}>
				<View style={styles.group}>
					<AppText bold muted>{t('settings.appearance')}</AppText>
					<View style={styles.themes}>
						{themeNames.map(option => (
							<ThemePreview key={option} name={option} selected={option === themeName}
								onPress={() => void chooseTheme(option)} />
						))}
					</View>
				</View>
				<Divider />
				<SelectRow title={t('settings.language')} value={languages[language].name}
					label={t('settings.languageValue', { language: languages[language].name })}
					options={supportedLanguages.map(option => languages[option].name)} disabled={busy}
					onSelect={index => void savePreference(() => setLanguage(supportedLanguages[index]), 'settings.languageSaveFailed')} />
				<View style={styles.row}>
					<AppText bold>{t('settings.calendar')}</AppText>
					<View style={[styles.calendar, square, { backgroundColor: theme.background }]}>
						{calendars.map(option => {
							const selected = option === calendar;
							return (
								<Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }}
									disabled={busy || selected}
									onPress={() => void savePreference(() => setCalendar(option), 'settings.calendarSaveFailed')}
									style={[styles.segment, square, selected && { backgroundColor: theme.green + '20' }]}>
									<AppText bold={selected} accent={selected} muted={!selected} style={styles.segmentText}>
										{t(`calendar.${option}`)}
									</AppText>
								</Pressable>
							);
						})}
					</View>
				</View>
				<SelectRow title={t('settings.startOfWeek')} value={weekDays[weekStartsOn]} options={weekDays}
					label={t('settings.startOfWeekValue', { day: weekDays[weekStartsOn] })}
					onSelect={index => void setWeekStartsOn(index)} />
				<Divider />
				<View style={styles.switchRow}>
					<AppText bold style={styles.flex}>{t('settings.highlights')}</AppText>
					<Switch
						accessibilityLabel={t('settings.enableHighlights')}
						value={highlightsEnabled}
						onValueChange={value => void setHighlightsEnabled(value)}
						trackColor={{ false: theme.border, true: theme.green }}
						thumbColor={theme.surface}
					/>
				</View>
				{highlightsEnabled ? (
					<View style={styles.group}>
						<AppText bold>{t('settings.highlightColors')}</AppText>
						<AppText muted style={styles.caption}>{t('settings.highlightRetention')}</AppText>
						<View style={styles.palette}>
							{highlightPalette.map(color => (
								<View key={color} style={[styles.chip, square, { backgroundColor: theme.surfaceRaised }]}>
									<View style={[styles.swatch, square, { backgroundColor: color }]} />
									<Pressable accessibilityRole="button" accessibilityLabel={t('settings.removeColor', { color })}
										disabled={highlightPalette.length <= 1}
										onPress={() => void updateHighlightPalette(highlightPalette.filter(item => item !== color))}
										style={[styles.remove, highlightPalette.length <= 1 && styles.disabled]}>
										<Icon path="M6 6l12 12M6 18 18 6" color={theme.muted} size={16} />
									</Pressable>
								</View>
							))}
						</View>
						<Button style={primary} title={t('settings.addColor')} onPress={() => setColorPickerOpen(true)} />
						{colorPickerOpen ? (
							<Picker title={t('settings.addHighlightColor')} onClose={() => setColorPickerOpen(false)}>
								<AppText muted>{t('settings.pickReadableColor')}</AppText>
								<View style={styles.colorGrid}>
									{createReadableColorChoices().filter(color => !highlightPalette.includes(color)).map(color => (
										<Pressable key={color} accessibilityRole="button"
											accessibilityLabel={t('settings.addColorValue', { color })}
											onPress={() => {
												void updateHighlightPalette([...highlightPalette, color]);
												setColorPickerOpen(false);
											}}
											style={styles.colorChoice}>
											<View style={[styles.swatch, square, { backgroundColor: color }]} />
										</Pressable>
									))}
								</View>
								<Pressable onPress={() => setColorPickerOpen(false)} accessibilityRole="button" style={styles.done}>
									<AppText accent bold>{t('common.done')}</AppText>
								</Pressable>
							</Picker>
						) : null}
					</View>
				) : null}
			</Section>
			<HealthSettings onOpen={() => setExpandedSection(null)} />
			<Section {...sectionProps} name="security" title={t('settings.security')}
				summary={t(appLockEnabled ? 'settings.lockOn' : 'settings.lockOff')}>
				<View style={styles.switchRow}>
					<AppText bold style={styles.flex}>{t('settings.appLock')}</AppText>
					<Switch
						accessibilityLabel={t('settings.appLockLabel')}
						value={appLockEnabled}
						onValueChange={value => void toggleAppLock(value)}
						disabled={appLockBusy || (!appLockEnabled && !deviceAuthenticationAvailable)}
						trackColor={{ false: theme.border, true: theme.green }}
						thumbColor={theme.surface}
					/>
				</View>
				<AppText muted>{t('settings.appLockHint')}</AppText>
				{!deviceAuthenticationAvailable && !appLockEnabled ? (
					<AppText muted style={styles.caption}>{t('settings.appLockSetup')}</AppText>
				) : null}
			</Section>
			<Section {...sectionProps} name="backup" title={t('backup.section')} summary={t('backup.summary')}>
				<AppText muted>{t('backup.localStorage')}</AppText>
				<Divider />
				<AppText bold style={styles.heading}>{t('backup.create')}</AppText>
				<AppText muted>{t(Platform.OS === 'android' ? 'backup.androidHint' : 'backup.iosHint')}</AppText>
				<AppText>{t('backup.privacy')}</AppText>
				<Button title={busy ? t('common.wait') : t(Platform.OS === 'android' ? 'backup.saveZip' : 'backup.shareZip')}
					style={primary} onPress={exportFile} disabled={busy} />
				{Platform.OS === 'android' ? (
					<Button title={busy ? t('common.wait') : t('backup.changeFolder')}
						style={action} onPress={changeBackupFolder} disabled={busy} secondary />
				) : null}
				<Divider />
				<AppText bold style={styles.heading}>{t('backup.restore')}</AppText>
				<AppText>{t('backup.restoreHint')}</AppText>
				<Button title={busy ? t('common.wait') : t('backup.restoreFromFile')}
					style={action} onPress={importFile} disabled={busy} danger />
			</Section>
			<Section {...sectionProps} name="about" title={t('about.title')} summary={version}>
				<AppText>{t('about.thanks')}</AppText>
				<Pressable accessibilityRole="link" onPress={openFeedbackEmail} style={styles.email}>
					<Icon path="M3 6h18v12H3z M3 6l9 7 9-7" color={theme.green} size={18} />
					<AppText accent contentDirection="ltr" style={styles.emailLink}>aliasqar.aqchelou@gmail.com</AppText>
				</Pressable>
				<Divider />
				<AppText muted>{version}</AppText>
			</Section>
		</Page>
	);
}

const sectionIcons = {
	preferences: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
	security: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8.5 12l2.5 2.5 5-5',
	backup: 'M3 8V5q0-2 2-2h14q2 0 2 2v3z M5 8v11q0 2 2 2h10q2 0 2-2V8 M9 12h6',
	about: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5m0-9v.5',
};
type SectionName = keyof typeof sectionIcons;

function Icon({ path, color, size = 20 }: { path: string; color: string; size?: number }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
			<Path d={path} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
		</Svg>
	);
}

function Divider() {
	const { theme } = useTheme();
	return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

function Section({ name, title, summary, expandedSection, toggleSection, children }: {
	name: SectionName;
	title: string;
	summary: string;
	expandedSection: SectionName | null;
	toggleSection: (section: SectionName) => void;
	children: ReactNode;
}) {
	const { theme } = useTheme();
	const expanded = name === expandedSection;
	return (
		<View style={[styles.panel, theme.terminal && styles.terminalPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
			<Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => toggleSection(name)}
				style={({ pressed }) => [styles.header, pressed && styles.pressed]}>
				<Icon path={sectionIcons[name]} color={theme.green} />
				<View style={styles.flex}>
					<AppText bold style={styles.sectionTitle}>{title}</AppText>
					{!expanded && <AppText muted style={styles.caption}>{summary}</AppText>}
				</View>
				<Icon path={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} color={theme.muted} />
			</Pressable>
			{expanded && <View style={styles.content}>{children}</View>}
		</View>
	);
}

const themeLabels: Record<ThemeName, Message> = {
	Dark: 'settings.themeDark',
	Light: 'settings.themeLight',
	Legacy: 'settings.themeLegacy',
	Pink: 'settings.themePink',
};

function ThemePreview({ name, selected, onPress }: { name: ThemeName; selected: boolean; onPress: () => void }) {
	const { t } = useLocale();
	const { theme } = useTheme();
	const palette = themes[name];
	const square = name === 'Legacy' && styles.square;
	return (
		<Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress}
			style={({ pressed }) => [styles.tile, theme.terminal && styles.square, {
				backgroundColor: palette.background,
				borderColor: selected ? theme.green : theme.border,
			}, pressed && styles.pressed]}>
			<View style={[styles.preview, square, { backgroundColor: palette.surface, borderColor: palette.border }]}>
				<View style={styles.previewText}>
					<View style={[styles.line, square, { backgroundColor: palette.white }]} />
					<View style={[styles.line, styles.short, square, { backgroundColor: palette.muted }]} />
				</View>
				<Svg width={40} height={20} viewBox="0 0 40 20" fill="none">
					<Path d="M1 17L10 9 16 13 27 3 33 8 39 2V20H1Z" fill={palette.green} fillOpacity={0.14} />
					<Path d="M1 17L10 9 16 13 27 3 33 8 39 2" stroke={palette.green} strokeWidth={2} strokeLinejoin="round" />
				</Svg>
			</View>
			<View style={styles.tileLabel}>
				<AppText bold style={[styles.flex, { color: palette.white }]}>{t(themeLabels[name])}</AppText>
				{selected && (
					<View style={[styles.check, square, { backgroundColor: palette.green }]}>
						<Icon path="m5 12 5 5 9-10" color={palette.background} size={16} />
					</View>
				)}
			</View>
		</Pressable>
	);
}

function Picker({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
	const { theme } = useTheme();
	const { direction } = useLocale();
	return (
		<Modal transparent animationType="fade" onRequestClose={onClose}>
			<View style={[styles.overlay, { direction }]}>
				<Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
				<View style={[styles.picker, theme.terminal && styles.terminalPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
					<ScrollView contentContainerStyle={styles.pickerContent}>
						<AppText bold style={styles.pickerTitle}>{title}</AppText>
						{children}
					</ScrollView>
				</View>
			</View>
		</Modal>
	);
}

function SelectRow({ title, label, value, options, disabled = false, onSelect }: {
	title: string;
	label: string;
	value: string;
	options: string[];
	disabled?: boolean;
	onSelect: (index: number) => void;
}) {
	const { theme } = useTheme();
	const [open, setOpen] = useState(false);
	return (
		<View style={styles.row}>
			<AppText bold>{title}</AppText>
			<Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open, disabled }}
				disabled={disabled} onPress={() => setOpen(true)} style={styles.value}>
				<AppText accent style={styles.shrink}>{value}</AppText>
				<Icon path="m6 9 6 6 6-6" color={theme.muted} size={16} />
			</Pressable>
			{open && (
				<Picker title={title} onClose={() => setOpen(false)}>
					{options.map((option, index) => {
						const selected = option === value;
						return (
							<Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected }}
								onPress={() => { setOpen(false); onSelect(index); }}
								style={[styles.option, theme.terminal && styles.square, selected && { backgroundColor: theme.green + '20' }]}>
								<AppText bold={selected} accent={selected} style={styles.flex}>{option}</AppText>
								{selected && <Icon path="m5 12 5 5 9-10" color={theme.green} />}
							</Pressable>
						);
					})}
				</Picker>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	page: { gap: 12 },
	title: { fontSize: 24, lineHeight: 32, letterSpacing: -0.5, marginBottom: 4 },
	sectionTitle: { fontSize: 17, lineHeight: 24 },
	heading: { fontSize: 15, lineHeight: 21 },
	caption: { fontSize: 12, lineHeight: 17 },
	panel: { paddingHorizontal: 14, borderRadius: 16 },
	terminalPanel: { borderWidth: 1, borderRadius: 0 },
	square: { borderRadius: 0 },
	pressed: { opacity: 0.65 },
	disabled: { opacity: 0.35 },
	flex: { flex: 1 },
	shrink: { flexShrink: 1 },
	header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 13 },
	content: { gap: 10, paddingBottom: 16 },
	group: { gap: 8 },
	divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
	themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	tile: { flexGrow: 1, flexBasis: '46%', padding: 8, gap: 6, borderRadius: 12, borderWidth: 1.5 },
	preview: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth },
	previewText: { flex: 1, gap: 5 },
	line: { height: 3, borderRadius: 2 },
	short: { width: '65%' },
	tileLabel: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
	check: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
	row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10, rowGap: 4 },
	value: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minHeight: 44, minWidth: 100, maxWidth: '100%' },
	calendar: { flexDirection: 'row', padding: 3, borderRadius: 13, maxWidth: '100%' },
	segment: { flexShrink: 1, paddingHorizontal: 12, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
	segmentText: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
	switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
	palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	chip: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, paddingStart: 7 },
	swatch: { width: 30, height: 30, borderRadius: 15 },
	remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
	action: { borderRadius: 11, paddingVertical: 10 },
	email: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8 },
	emailLink: { flexShrink: 1, textDecorationLine: 'underline' },
	overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0009' },
	picker: { width: '100%', maxWidth: 360, maxHeight: '100%', borderRadius: 16, overflow: 'hidden' },
	pickerContent: { padding: 14, gap: 4 },
	pickerTitle: { marginBottom: 6, fontSize: 17, lineHeight: 24 },
	option: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
	colorGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 },
	colorChoice: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
	done: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
});
