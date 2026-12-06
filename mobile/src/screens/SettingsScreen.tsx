import { useState } from 'react';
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
} from '../database';
import { AppText, Button, Card, Page } from '../components/ui';
import { ThemeName, themeNames, themes, useTheme } from '../theme';
import { useAppLock } from '../AppLockProvider';

export default function SettingsScreen() {
	const [busy, setBusy] = useState(false);
	const [weekStartMenuOpen, setWeekStartMenuOpen] = useState(false);
	const [expandedSection, setExpandedSection] = useState<
		'appearance' | 'security' | 'preferences' | 'backup' | 'about' | null
	>('appearance');
	const { theme, themeName, setTheme, weekStartsOn, setWeekStartsOn } = useTheme();
	const {
		enabled: appLockEnabled,
		deviceAuthenticationAvailable,
		busy: appLockBusy,
		enable: enableAppLock,
		disable: disableAppLock,
	} = useAppLock();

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

	const toggleSection = (section: 'appearance' | 'security' | 'preferences' | 'backup' | 'about') => {
		setExpandedSection(current => (current === section ? null : section));
	};

	return (
		<Page>
			<AppText bold accent style={styles.title}>
				SETTINGS
			</AppText>
			<Card>
				<AccordionHeader
					title="APPEARANCE"
					expanded={expandedSection === 'appearance'}
					onPress={() => toggleSection('appearance')}
				/>
				{expandedSection === 'appearance' ? (
					<View style={styles.sectionContent}>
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
												backgroundColor: selected
													? theme.surfaceRaised
													: theme.surface,
												borderColor: selected ? theme.green : theme.border,
											},
										]}
									>
										<View style={styles.themeSwatches}>
											{[
												palette.background,
												palette.surface,
												palette.green,
												palette.muted,
											].map(color => (
												<View
													key={color}
													style={[
														styles.themeSwatch,
														{ backgroundColor: color },
													]}
												/>
											))}
										</View>
										<AppText bold={selected} accent={selected}>
											{option}
										</AppText>
									</Pressable>
								);
							})}
						</View>
					</View>
				) : null}
			</Card>
			<Card>
				<AccordionHeader title="PREFERENCES" expanded={expandedSection === 'preferences'} onPress={() => toggleSection('preferences')} />
				{expandedSection === 'preferences' ? (
					<View style={styles.sectionContent}>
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
					</View>
				) : null}
			</Card>
			<Card>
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
			<Card>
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
			<Card>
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
	title: { fontSize: 19, letterSpacing: 1.5 },
	accordionHeader: {
		minHeight: 40,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	sectionContent: { gap: 12, paddingTop: 12 },
	preferenceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
	preferenceLabel: { flex: 1 },
	weekStartSelect: { minWidth: 140, minHeight: 44, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
	selectOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0008' },
	selectMenu: { width: '100%', maxWidth: 360, borderWidth: 1, borderRadius: 8, paddingVertical: 6 },
	selectOption: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
	securityRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
	securityCopy: { flex: 1, gap: 4 },
	securityHint: { fontSize: 11 },
	contactRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
	emailLink: { textDecorationLine: 'underline' },
	themeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
	themeOption: {
		flexGrow: 1,
		flexBasis: '45%',
		minHeight: 76,
		borderWidth: 1,
		borderRadius: 6,
		padding: 10,
		gap: 8,
	},
	themeSwatches: { flexDirection: 'row', gap: 5 },
	themeSwatch: { width: 14, height: 14, borderRadius: 7 },
});
