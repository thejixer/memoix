import { useEffect, useState } from 'react';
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
	const [busy, setBusy] = useState(false);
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
			.catch(error => Alert.alert('Could not load highlight colors', error instanceof Error ? error.message : String(error)));
		return () => {
			active = false;
		};
	}, []);

	const updateHighlightPalette = async (nextPalette: string[]) => {
		try {
			await persistHighlightPalette(nextPalette);
			setHighlightPalette(nextPalette);
		} catch (error) {
			Alert.alert('Could not save highlight colors', error instanceof Error ? error.message : String(error));
		}
	};

	const chooseTheme = async (nextTheme: ThemeName) => {
		try {
			await setTheme(nextTheme);
		} catch (error) {
			Alert.alert(
				'Could not save theme',
				error instanceof Error ? error.message : String(error),
			);
		}
	};

	const exportFile = async () => {
		setBusy(true);
		try {
			await exportBackup();
		} catch (error) {
			Alert.alert(
				'Backup failed',
				error instanceof Error ? error.message : String(error),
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
					'Backup folder saved',
					'Future backups will be saved in this folder.',
				);
			}
		} catch (error) {
			Alert.alert(
				'Folder selection failed',
				error instanceof Error ? error.message : String(error),
			);
		} finally {
			setBusy(false);
		}
	};

	const importFile = async () => {
		if (!(await confirmRestore())) return;
		setBusy(true);
		try {
			const restored = await restoreBackup();
			if (restored) {
				setHighlightPalette(await getHighlightPalette());
				Alert.alert(
					'Backup restored',
					'Your local data has been replaced with the backup.',
				);
			}
		} catch (error) {
			Alert.alert(
				'Restore failed',
				error instanceof Error ? error.message : String(error),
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
				'Could not open email',
				error instanceof Error ? error.message : String(error),
			);
		}
	};

	const toggleAppLock = async (nextEnabled: boolean) => {
		try {
			if (nextEnabled) await enableAppLock();
			else await disableAppLock();
		} catch (error) {
			Alert.alert(
				nextEnabled ? 'Could not enable app lock' : 'Could not disable app lock',
				error instanceof Error ? error.message : String(error),
			);
		}
	};

	const toggleSection = (section: 'security' | 'preferences' | 'backup' | 'about') => {
		setExpandedSection(current => (current === section ? null : section));
	};

	return (
		<Page style={styles.settingsPage}>
			<View style={styles.pageHeading}>
				<AppText bold style={styles.title}>Settings</AppText>
				<AppText muted>Personalize your Memoix experience</AppText>
			</View>
			<Card style={styles.settingsCard}>
				<AccordionHeader title="PREFERENCES" expanded={expandedSection === 'preferences'} onPress={() => toggleSection('preferences')} />
				{expandedSection === 'preferences' ? (
					<View style={styles.sectionContent}>
						<View style={styles.preferenceGroup}>
							<AppText bold muted style={styles.groupLabel}>APPEARANCE</AppText>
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
												{
													backgroundColor: selected ? theme.surfaceRaised : theme.surface,
													borderColor: selected ? theme.green : theme.border,
												},
											]}
										>
											<AppText bold={selected} accent={selected} style={styles.themeName} numberOfLines={1}>
												{option}
											</AppText>
											<View style={styles.themeSwatches}>
												{[palette.background, palette.surface, palette.green, palette.muted].map((color, index) => (
													<View key={`${option}-${index}`} style={[styles.themeSwatch, { backgroundColor: color }]} />
												))}
											</View>
										</Pressable>
									);
								})}
							</View>
						</View>
						<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
						<View style={styles.preferenceRow}>
							<AppText bold style={styles.preferenceLabel}>START OF THE WEEK</AppText>
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={`Start of the week: ${weekDays[weekStartsOn]}`}
								accessibilityState={{ expanded: weekStartMenuOpen }}
								onPress={() => setWeekStartMenuOpen(true)}
								style={[styles.weekStartSelect, { backgroundColor: theme.surface, borderColor: theme.border }]}
							>
								<AppText>{weekDays[weekStartsOn]}</AppText>
								<Svg width={16} height={16} viewBox="0 0 24 24" fill="none"><Path d="m6 9 6 6 6-6" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
							</Pressable>
						</View>
						<Modal visible={weekStartMenuOpen} transparent animationType="fade" onRequestClose={() => setWeekStartMenuOpen(false)}>
							<Pressable style={styles.selectOverlay} onPress={() => setWeekStartMenuOpen(false)}>
								<View style={[styles.selectMenu, { backgroundColor: theme.surface, borderColor: theme.border }]}>
									{weekDays.map((day, index) => {
										const selected = weekStartsOn === index;
										return <Pressable key={day} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { void setWeekStartsOn(index); setWeekStartMenuOpen(false); }} style={[styles.selectOption, selected && { backgroundColor: theme.surfaceRaised }]}><AppText accent={selected} bold={selected}>{day}</AppText></Pressable>;
									})}
								</View>
							</Pressable>
						</Modal>
		<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
		<View style={styles.preferenceRow}>
			<AppText bold style={styles.preferenceLabel}>TEXT HIGHLIGHTS</AppText>
			<Switch
				accessibilityLabel="Enable text highlights"
				value={highlightsEnabled}
				onValueChange={value => void setHighlightsEnabled(value)}
				trackColor={{ false: theme.border, true: theme.green }}
				thumbColor={theme.surface}
			/>
		</View>
		<View style={[styles.preferenceDivider, { backgroundColor: theme.border }]} />
		<View style={styles.preferenceGroup}>
			<AppText bold muted style={styles.groupLabel}>HIGHLIGHT COLORS</AppText>
			<AppText muted>Colors removed here remain on memories already using them.</AppText>
			<View style={styles.highlightPalette}>
				{highlightPalette.map(color => (
					<View key={color} style={styles.paletteItem}>
						<View style={[styles.paletteSwatch, { backgroundColor: color, borderColor: theme.border }]} />
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={`Remove highlight color ${color}`}
							disabled={highlightPalette.length <= 1}
							onPress={() => void updateHighlightPalette(highlightPalette.filter(item => item !== color))}
							style={[styles.removeColorButton, { borderColor: theme.border, opacity: highlightPalette.length <= 1 ? 0.35 : 1 }]}
						>
							<AppText muted>×</AppText>
						</Pressable>
					</View>
				))}
			</View>
			<Button title="ADD COLOR" secondary onPress={() => setColorPickerOpen(true)} />
		</View>
		<Modal visible={colorPickerOpen} transparent animationType="fade" onRequestClose={() => setColorPickerOpen(false)}>
			<View style={styles.selectOverlay}>
				<Pressable style={StyleSheet.absoluteFill} onPress={() => setColorPickerOpen(false)} />
				<View style={[styles.colorPicker, { backgroundColor: theme.surface, borderColor: theme.border }]}>
					<AppText bold accent>ADD HIGHLIGHT COLOR</AppText>
					<AppText muted>Choose a readable color for highlighted text.</AppText>
					<View style={styles.colorChoiceGrid}>
						{createReadableColorChoices().filter(color => !highlightPalette.includes(color)).map(color => (
							<Pressable
								key={color}
								accessibilityRole="button"
								accessibilityLabel={`Add highlight color ${color}`}
								onPress={() => {
									void updateHighlightPalette([...highlightPalette, color]);
									setColorPickerOpen(false);
								}}
								style={[styles.colorChoice, { backgroundColor: color, borderColor: theme.border }]}
							/>
						))}
					</View>
					<Pressable onPress={() => setColorPickerOpen(false)} style={styles.colorPickerDone}>
						<AppText accent bold>DONE</AppText>
					</Pressable>
				</View>
			</View>
		</Modal>
					</View>
				) : null}
			</Card>
			<Card style={styles.settingsCard}>
				<AccordionHeader
					title="SECURITY"
					expanded={expandedSection === 'security'}
					onPress={() => toggleSection('security')}
				/>
				{expandedSection === 'security' ? (
					<View style={styles.sectionContent}>
						<View style={styles.securityRow}>
							<View style={styles.securityCopy}>
								<AppText bold>APP LOCK</AppText>
								<AppText muted>
									Require your device biometrics when you return to Memoix. Your device passcode may be used as a fallback.
								</AppText>
							</View>
							<Switch
								accessibilityLabel="Require authentication to open Memoix"
								value={appLockEnabled}
								onValueChange={value => void toggleAppLock(value)}
								disabled={appLockBusy || (!appLockEnabled && !deviceAuthenticationAvailable)}
								trackColor={{ false: theme.border, true: theme.green }}
								thumbColor={theme.surface}
							/>
						</View>
						{!deviceAuthenticationAvailable && !appLockEnabled ? (
							<AppText muted style={styles.securityHint}>
								Set up Face ID, fingerprint, or another biometric in your device settings to enable app lock.
							</AppText>
						) : null}
					</View>
				) : null}
			</Card>
			<Card style={styles.settingsCard}>
				<AccordionHeader
					title="BACKUP & RESTORE"
					expanded={expandedSection === 'backup'}
					onPress={() => toggleSection('backup')}
				/>
				{expandedSection === 'backup' ? (
					<View style={styles.sectionContent}>
						<AppText bold>OFFLINE DATA</AppText>
						<AppText muted>
							Your memories, tags, and people stay in a local SQLite database;
							avatar thumbnails stay in private app storage. No account or network connection is
							required.
						</AppText>
						<AppText bold accent>
							CREATE BACKUP
						</AppText>
						<AppText muted>
							{Platform.OS === 'android'
								? 'Backups are saved to your selected folder. Choose a folder the first time, or change it later.'
								: 'Export a portable .zip backup using the share sheet.'}{' '}
							Store a copy somewhere safe; app data can be lost if the app is
							uninstalled or the device is lost. Backup files are not encrypted,
							so save them somewhere private.
						</AppText>
						<Button
							title={
								busy
									? 'PLEASE WAIT…'
									: Platform.OS === 'android'
										? 'SAVE ZIP BACKUP'
										: 'SHARE ZIP BACKUP'
							}
							onPress={exportFile}
							disabled={busy}
						/>
						{Platform.OS === 'android' ? (
							<Button
								title={busy ? 'PLEASE WAIT…' : 'SELECT / CHANGE BACKUP FOLDER'}
								onPress={changeBackupFolder}
								disabled={busy}
								secondary
							/>
						) : null}
						<AppText bold accent>
							RESTORE BACKUP
						</AppText>
						<AppText muted>
							Choose a Memoix .db backup. The file is validated before restore.
							Restoring replaces all current memories, people, and tags on this
							device.
						</AppText>
						<Button
							title={busy ? 'PLEASE WAIT…' : 'RESTORE FROM FILE'}
							onPress={importFile}
							disabled={busy}
							danger
						/>
					</View>
				) : null}
			</Card>
			<Card style={styles.settingsCard}>
				<AccordionHeader
					title="ABOUT"
					expanded={expandedSection === 'about'}
					onPress={() => toggleSection('about')}
				/>
				{expandedSection === 'about' ? (
					<View style={styles.sectionContent}>
						<AppText muted>
							Thanks for using Memoix! I hope it helps you keep your thoughts
							and memories organized. Have feedback or suggestions? I&apos;d
							love to hear from you.
						</AppText>
						<View style={styles.contactRow}>
							<AppText muted>Contact: </AppText>
							<Pressable
								accessibilityRole="link"
								onPress={() => void openFeedbackEmail()}
							>
								<AppText accent style={styles.emailLink}>
									aliasqar.aqchelou@gmail.com
								</AppText>
							</Pressable>
						</View>
					</View>
				) : null}
			</Card>
		</Page>
	);
}

const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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
