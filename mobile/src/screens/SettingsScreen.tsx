import { errorMessage, Direction, languages, Message, supportedLanguages, useLocale, weekdayDate } from '../locale';
import { calendars } from '../calendar';
import { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import {
	Alert,
	Linking,
	Modal,
	Platform,
	Pressable,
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
import { AppText, Button, Card, Page } from '../components/ui';
import { ThemeName, themeNames, themes, useTheme } from '../theme';
import { useAppLock } from '../AppLockProvider';
import { createReadableColorChoices, DEFAULT_HIGHLIGHT_COLORS } from '../textHighlights';

export default function SettingsScreen() {
	const { direction, formatDate, language, calendar, setCalendar, reloadLocale, setLanguage, t } = useLocale();
	const weekDays = Array.from({ length: 7 }, (_, day) => formatDate(weekdayDate(day), { weekday: 'long' }));
	const [busy, setBusy] = useState(false);
	const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
	const [weekStartMenuOpen, setWeekStartMenuOpen] = useState(false);
	const [highlightPalette, setHighlightPalette] = useState<string[]>(DEFAULT_HIGHLIGHT_COLORS);
	const [colorPickerOpen, setColorPickerOpen] = useState(false);
	const [expandedSection, setExpandedSection] = useState<
		'security' | 'preferences' | 'backup' | 'about' | null
	>('preferences');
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
			const restored = await restoreBackup();
			if (restored) {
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

	const toggleSection = (section: 'security' | 'preferences' | 'backup' | 'about') => {
		setExpandedSection(current => (current === section ? null : section));
	};

	return (
		<Page style={styles.settingsPage}>
			<View style={styles.pageHeading}>
				<AppText bold style={styles.title}>{t('common.settings')}</AppText>
				<AppText muted>{t('settings.personalize')}</AppText>
			</View>
			<Card style={[styles.settingsCard, theme.terminal && styles.terminalSquare]}>
				<AccordionHeader title={t('common.preferences')} expanded={expandedSection === 'preferences'} onPress={() => toggleSection('preferences')} />
				{expandedSection === 'preferences' ? (
					<View style={styles.sectionContent}>
						<View style={styles.preferenceGroup}>
							<AppText bold muted style={styles.groupLabel}>{t('settings.appearance')}</AppText>
							<View style={styles.themeOptions}>
								{themeNames.map(option => {
									const palette = themes[option];
									const selected = themeName === option;
									return (
										<Pressable
											key={option}
											accessibilityRole="radio"
											accessibilityState={{ selected }}
											onPress={() => void chooseTheme(option)}
											style={[
												styles.themeOption,
												theme.terminal && styles.terminalSquare,
												{
													backgroundColor: selected ? theme.surfaceRaised : theme.surface,
													borderColor: selected ? theme.green : theme.border,
												},
											]}
										>
											<AppText bold={selected} accent={selected} style={styles.themeName} numberOfLines={1}>
												{t(themeLabels[option])}
											</AppText>
											<View style={styles.themeSwatches}>
												{[palette.background, palette.surface, palette.green, palette.muted].map((color, index) => (
													<View key={`${option}-${index}`} style={[styles.themeSwatch, theme.terminal && styles.terminalSquare, { backgroundColor: color }]} />
												))}
											</View>
										</Pressable>
									);
								})}
							</View>
						</View>
						<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
						<View style={styles.preferenceRow}>
							<AppText bold style={styles.preferenceLabel}>{t('settings.language')}</AppText>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={t('settings.languageValue', { language: languages[language].name })}
								accessibilityState={{ expanded: languageMenuOpen, disabled: busy }}
								disabled={busy}
								onPress={() => setLanguageMenuOpen(true)}
								style={[styles.weekStartSelect, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surface, borderColor: theme.border }]}
							>
								<AppText>{languages[language].name}</AppText>
								<Svg width={16} height={16} viewBox="0 0 24 24" fill="none"><Path d="m6 9 6 6 6-6" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
							</Pressable>
						</View>
						<Modal visible={languageMenuOpen} transparent animationType="fade" onRequestClose={() => setLanguageMenuOpen(false)}>
							<Pressable style={[styles.selectOverlay, { direction }]} onPress={() => setLanguageMenuOpen(false)}>
								<View style={[styles.selectMenu, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surface, borderColor: theme.border }]}>
									{supportedLanguages.map(option => {
										const selected = language === option;
										return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { setLanguageMenuOpen(false); void savePreference(() => setLanguage(option), 'settings.languageSaveFailed'); }} style={[styles.selectOption, selected && { backgroundColor: theme.surfaceRaised }]}><AppText accent={selected} bold={selected}>{languages[option].name}</AppText></Pressable>;
									})}
								</View>
							</Pressable>
						</Modal>
						<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
						<View style={styles.preferenceRow}>
							<AppText bold style={styles.preferenceLabel}>{t('settings.calendar')}</AppText>
							<View style={styles.options}>
								{calendars.map(option => (
									<PreferenceChoice
										key={option}
										title={t(`calendar.${option}`)}
										direction={direction}
										selected={option === calendar}
										disabled={busy}
										onPress={() => savePreference(() => setCalendar(option), 'settings.calendarSaveFailed')}
									/>
								))}
							</View>
						</View>
						<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
						<View style={styles.preferenceRow}>
							<AppText bold style={styles.preferenceLabel}>{t('settings.startOfWeek')}</AppText>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={t('settings.startOfWeekValue', { day: weekDays[weekStartsOn] })}
								accessibilityState={{ expanded: weekStartMenuOpen }}
								onPress={() => setWeekStartMenuOpen(true)}
								style={[styles.weekStartSelect, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surface, borderColor: theme.border }]}
							>
								<AppText>{weekDays[weekStartsOn]}</AppText>
								<Svg width={16} height={16} viewBox="0 0 24 24" fill="none"><Path d="m6 9 6 6 6-6" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
							</Pressable>
						</View>
						<Modal visible={weekStartMenuOpen} transparent animationType="fade" onRequestClose={() => setWeekStartMenuOpen(false)}>
							<Pressable style={[styles.selectOverlay, { direction }]} onPress={() => setWeekStartMenuOpen(false)}>
								<View style={[styles.selectMenu, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surface, borderColor: theme.border }]}>
									{weekDays.map((day, index) => {
										const selected = weekStartsOn === index;
										return <Pressable key={index} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { void setWeekStartsOn(index); setWeekStartMenuOpen(false); }} style={[styles.selectOption, selected && { backgroundColor: theme.surfaceRaised }]}><AppText accent={selected} bold={selected}>{day}</AppText></Pressable>;
									})}
								</View>
							</Pressable>
						</Modal>
		<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
		<View style={styles.preferenceRow}>
			<AppText bold style={styles.preferenceLabel}>{t('settings.highlights')}</AppText>
			<Switch
				accessibilityLabel={t('settings.enableHighlights')}
				value={highlightsEnabled}
				onValueChange={value => void setHighlightsEnabled(value)}
				trackColor={{ false: theme.border, true: theme.green }}
				thumbColor={theme.surface}
			/>
		</View>
					{highlightsEnabled ? (
						<View style={styles.preferenceGroup}>
							<AppText bold muted style={styles.groupLabel}>{t('settings.highlightColors')}</AppText>
							<AppText muted>{t('settings.highlightRetention')}</AppText>
							<View style={styles.highlightPalette}>
								{highlightPalette.map(color => (
									<View key={color} style={styles.paletteItem}>
										<View style={[styles.paletteSwatch, theme.terminal && styles.terminalSquare, { backgroundColor: color, borderColor: theme.border }]} />
										<Pressable
											accessibilityRole="button"
											accessibilityLabel={t('settings.removeColor', { color })}
											disabled={highlightPalette.length <= 1}
											onPress={() => void updateHighlightPalette(highlightPalette.filter(item => item !== color))}
											style={[styles.removeColorButton, theme.terminal && styles.terminalSquare, { borderColor: theme.border, opacity: highlightPalette.length <= 1 ? 0.35 : 1 }]}
										>
											<AppText muted>×</AppText>
										</Pressable>
									</View>
								))}
							</View>
							<Button title={t('settings.addColor')} secondary onPress={() => setColorPickerOpen(true)} />
							<Modal visible={colorPickerOpen} transparent animationType="fade" onRequestClose={() => setColorPickerOpen(false)}>
								<View style={[styles.selectOverlay, { direction }]}>
									<Pressable style={StyleSheet.absoluteFill} onPress={() => setColorPickerOpen(false)} />
									<View style={[styles.colorPicker, theme.terminal && styles.terminalSquare, { backgroundColor: theme.surface, borderColor: theme.border }]}>
										<AppText bold accent>{t('settings.addHighlightColor')}</AppText>
										<AppText muted>{t('settings.pickReadableColor')}</AppText>
										<View style={styles.colorChoiceGrid}>
											{createReadableColorChoices().filter(color => !highlightPalette.includes(color)).map(color => (
												<Pressable
													key={color}
													accessibilityRole="button"
													accessibilityLabel={t('settings.addColorValue', { color })}
													onPress={() => {
														void updateHighlightPalette([...highlightPalette, color]);
														setColorPickerOpen(false);
													}}
													style={[styles.colorChoice, theme.terminal && styles.terminalSquare, { backgroundColor: color, borderColor: theme.border }]}
												/>
											))}
										</View>
										<Pressable onPress={() => setColorPickerOpen(false)} style={styles.colorPickerDone}>
											<AppText accent bold>{t('common.done')}</AppText>
										</Pressable>
									</View>
								</View>
							</Modal>
						</View>
					) : null}
					</View>
				) : null}
			</Card>
			<Card style={[styles.settingsCard, theme.terminal && styles.terminalSquare]}>
				<AccordionHeader
					title={t('settings.security')}
					expanded={expandedSection === 'security'}
					onPress={() => toggleSection('security')}
				/>
				{expandedSection === 'security' ? (
					<View style={styles.sectionContent}>
						<View style={styles.securityRow}>
							<View style={styles.securityCopy}>
								<AppText bold>{t('settings.appLock')}</AppText>
								<AppText muted>
									{t('settings.appLockHint')}
								</AppText>
							</View>
							<Switch
								accessibilityLabel={t('settings.appLockLabel')}
								value={appLockEnabled}
								onValueChange={value => void toggleAppLock(value)}
								disabled={appLockBusy || (!appLockEnabled && !deviceAuthenticationAvailable)}
								trackColor={{ false: theme.border, true: theme.green }}
								thumbColor={theme.surface}
							/>
						</View>
						{!deviceAuthenticationAvailable && !appLockEnabled ? (
							<AppText muted style={styles.securityHint}>
								{t('settings.appLockSetup')}
							</AppText>
						) : null}
					</View>
				) : null}
			</Card>
			<Card style={[styles.settingsCard, theme.terminal && styles.terminalSquare]}>
				<AccordionHeader
					title={t('backup.section')}
					expanded={expandedSection === 'backup'}
					onPress={() => toggleSection('backup')}
				/>
				{expandedSection === 'backup' ? (
					<View style={styles.sectionContent}>
						<AppText bold>{t('backup.offlineData')}</AppText>
						<AppText muted>
							{t('backup.localStorage')}
						</AppText>
						<AppText bold accent>
							{t('backup.create')}
						</AppText>
						<AppText muted>
							{Platform.OS === 'android'
								? t('backup.androidHint')
								: t('backup.iosHint')}{' '}
							{t('backup.privacy')}
						</AppText>
						<Button
							title={
								busy
									? t('common.wait')
									: Platform.OS === 'android'
										? t('backup.saveZip')
										: t('backup.shareZip')
							}
							onPress={exportFile}
							disabled={busy}
						/>
						{Platform.OS === 'android' ? (
							<Button
								title={busy ? t('common.wait') : t('backup.changeFolder')}
								onPress={changeBackupFolder}
								disabled={busy}
								secondary
							/>
						) : null}
						<AppText bold accent>
							{t('backup.restore')}
						</AppText>
						<AppText muted>
							{t('backup.restoreHint')}
						</AppText>
						<Button
							title={busy ? t('common.wait') : t('backup.restoreFromFile')}
							onPress={importFile}
							disabled={busy}
							danger
						/>
					</View>
				) : null}
			</Card>
			<Card style={[styles.settingsCard, theme.terminal && styles.terminalSquare]}>
				<AccordionHeader
					title={t('about.title')}
					expanded={expandedSection === 'about'}
					onPress={() => toggleSection('about')}
				/>
				{expandedSection === 'about' ? (
					<View style={styles.sectionContent}>
						<AppText muted>
							{t('about.thanks')}
						</AppText>
						<View style={styles.contactRow}>
							<AppText muted>{t('about.contact')}</AppText>
							<Pressable
								accessibilityRole="link"
								onPress={() => void openFeedbackEmail()}
							>
								<AppText accent style={styles.emailLink}>
									aliasqar.aqchelou@gmail.com
								</AppText>
							</Pressable>
						</View>
						<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
						<AppText muted>
							{t('about.version', { version: Constants.expoConfig?.version ?? '—' })}
						</AppText>
					</View>
				) : null}
			</Card>
		</Page>
	);
}

const themeLabels: Record<ThemeName, Message> = {
	Dark: 'settings.themeDark',
	Light: 'settings.themeLight',
	Legacy: 'settings.themeLegacy',
	Pink: 'settings.themePink',
};

function PreferenceChoice({ title, direction, selected, disabled, onPress }: {
	title: string;
	direction: Direction;
	selected: boolean;
	disabled: boolean;
	onPress: () => void;
}) {
	const { theme } = useTheme();
	return (
		<Pressable
			accessibilityRole="radio"
			accessibilityState={{ selected, disabled }}
			disabled={disabled || selected}
			onPress={onPress}
			style={[styles.option, theme.terminal && styles.terminalSquare, { borderColor: selected ? theme.green : theme.border, backgroundColor: selected ? theme.surfaceRaised : theme.surface }]}
		>
			<AppText bold={selected} accent={selected} contentDirection={direction}>{title}</AppText>
		</Pressable>
	);
}

function AccordionHeader({
	title,
	expanded,
	onPress,
}: {
	title: string;
	expanded: boolean;
	onPress: () => void;
}) {
	const { theme } = useTheme();
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ expanded }}
			onPress={onPress}
			style={styles.accordionHeader}
		>
			<AppText bold accent>
				{title}
			</AppText>
			<Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
				<Path
					d={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'}
					stroke={theme.muted}
					strokeWidth={2}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			</Svg>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	terminalSquare: { borderRadius: 0 },
	settingsPage: { gap: 10, paddingHorizontal: 18 },
	pageHeading: { gap: 2, marginBottom: 4 },
	title: { fontSize: 27, lineHeight: 34, letterSpacing: -0.4 },
	settingsCard: { paddingHorizontal: 14, paddingVertical: 6, gap: 0, borderRadius: 12 },
	accordionHeader: {
		minHeight: 44,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	sectionContent: { gap: 12, paddingTop: 10, paddingBottom: 8 },
	preferenceGroup: { gap: 8 },
	groupLabel: { fontSize: 11, letterSpacing: 1 },
	preferenceDivider: { height: StyleSheet.hairlineWidth, marginVertical: 1 },
	preferenceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	preferenceLabel: { flex: 1 },
	options: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
	option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, borderWidth: 1 },
	weekStartSelect: { minWidth: 140, minHeight: 42, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
	selectOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0008' },
	selectMenu: { width: '100%', maxWidth: 360, borderWidth: 1, borderRadius: 8, paddingVertical: 6 },
	selectOption: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
	highlightPalette: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
	paletteItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
	paletteSwatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1 },
	removeColorButton: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
	colorPicker: { width: '100%', maxWidth: 360, borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
	colorChoiceGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 9 },
	colorChoice: { width: 32, height: 32, borderWidth: 1, borderRadius: 16 },
	colorPickerDone: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 },
	securityRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
	securityCopy: { flex: 1, gap: 4 },
	securityHint: { fontSize: 11 },
	contactRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
	emailLink: { textDecorationLine: 'underline' },
	themeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	themeOption: {
		flexGrow: 1,
		flexBasis: '46%',
		minHeight: 50,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		borderWidth: 1,
		borderRadius: 9,
		paddingHorizontal: 10,
		gap: 5,
	},
	themeName: { flexShrink: 1, fontSize: 12 },
	themeSwatches: { flexDirection: 'row', gap: 4 },
	themeSwatch: { width: 11, height: 11, borderRadius: 6 },
});
