import { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLocale } from '../locale';
import { useTheme } from '../theme';
import { AppText } from './ui';

const sectionIcons = {
	health: 'M12 21 4 13C-2 6 6 0 12 6c6-6 14 0 8 7z M4 12h5l2-3 2 6 2-3h5',
	preferences: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
	security: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8.5 12l2.5 2.5 5-5',
	backup: 'M3 8V5q0-2 2-2h14q2 0 2 2v3z M5 8v11q0 2 2 2h10q2 0 2-2V8 M9 12h6',
	about: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5m0-9v.5',
};
export type SectionName = keyof typeof sectionIcons;

export function Icon({ path, color, size = 20 }: { path: string; color: string; size?: number }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
			<Path d={path} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
		</Svg>
	);
}

export function Divider() {
	const { theme } = useTheme();
	return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

export type SectionProps = {
	expandedSection: SectionName | null;
	toggleSection: (section: SectionName) => void;
};

export function Section({ name, title, summary, expandedSection, toggleSection, children, control, collapsible = true }: SectionProps & {
	name: SectionName;
	title: string;
	summary: string;
	children: ReactNode;
	control?: ReactNode;
	collapsible?: boolean;
}) {
	const { theme } = useTheme();
	const expanded = collapsible && name === expandedSection;
	return (
		<View style={[styles.panel, theme.terminal && styles.terminalPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
			<View style={styles.row}>
				<Pressable accessibilityRole={collapsible ? 'button' : undefined} disabled={!collapsible}
					accessibilityState={collapsible ? { expanded } : undefined} onPress={() => toggleSection(name)}
					style={({ pressed }) => [styles.header, pressed && styles.pressed]}>
					<Icon path={sectionIcons[name]} color={theme.green} />
					<View style={styles.flex}>
						<AppText bold style={styles.sectionTitle}>{title}</AppText>
						{!expanded && !!summary && <AppText muted style={styles.caption}>{summary}</AppText>}
					</View>
					{collapsible && <Icon path={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} color={theme.muted} />}
				</Pressable>
				{control}
			</View>
			{expanded && <View style={styles.content}>{children}</View>}
		</View>
	);
}

export function Picker({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
	const { theme } = useTheme();
	const { direction } = useLocale();
	return (
		<Modal transparent animationType="fade" onRequestClose={onClose}>
			<View style={[styles.overlay, { direction }]}>
				<Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
				<View style={[styles.picker, theme.terminal && styles.terminalPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
					<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.pickerContent}>
						<AppText bold style={styles.pickerTitle}>{title}</AppText>
						{children}
					</ScrollView>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
	sectionTitle: { fontSize: 17, lineHeight: 24 },
	caption: { fontSize: 12, lineHeight: 17 },
	panel: { paddingHorizontal: 14, borderRadius: 16 },
	terminalPanel: { borderWidth: 1, borderRadius: 0 },
	pressed: { opacity: 0.65 },
	flex: { flex: 1 },
	header: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 13 },
	content: { gap: 10, paddingBottom: 16 },
	divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
	overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0009' },
	picker: { width: '100%', maxWidth: 360, maxHeight: '100%', borderRadius: 16, overflow: 'hidden' },
	pickerContent: { padding: 14, gap: 4 },
	pickerTitle: { marginBottom: 6, fontSize: 17, lineHeight: 24 },
});
