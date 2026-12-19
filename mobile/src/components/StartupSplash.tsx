import { useLocale } from '../locale';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { AppText } from './ui';
import { useTheme } from '../theme';

export default function StartupSplash({ showCopy }: { showCopy: boolean }) {
  const { direction, t } = useLocale();
  const { theme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.brand}>
        <View style={[styles.markFrame, theme.terminal && styles.terminalSquare, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          <Image
            source={require('../../assets/splash-icon.png')}
            resizeMode="contain"
            style={styles.mark}
          />
        </View>
        <Text style={[styles.wordmark, { color: theme.white, direction: 'ltr', writingDirection: 'ltr' }]}>
          memo<Text style={{ color: theme.green }}>ix</Text>
        </Text>
        <Text style={[styles.tagline, { color: theme.muted, writingDirection: direction }, direction === 'rtl' && { letterSpacing: 0 }]}>
          {showCopy ? t('common.tagline') : ' '}
        </Text>
        <View style={[styles.accentLine, theme.terminal && styles.terminalSquare, { backgroundColor: theme.green }]} />
      </View>
      <View style={styles.loading}>
        <ActivityIndicator color={theme.green} />
        <AppText accent>{showCopy ? t('startup.opening') : ' '}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  terminalSquare: { borderRadius: 0 },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  brand: { alignItems: 'center' },
  markFrame: {
    width: 224,
    height: 224,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 64,
    borderWidth: 1,
  },
  mark: { width: '100%', height: '100%' },
  wordmark: {
    marginTop: 28,
    fontSize: 50,
    fontWeight: '700',
    letterSpacing: -3.5,
    lineHeight: 58,
  },
  tagline: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2.4,
  },
  accentLine: {
    width: 34,
    height: 2,
    marginTop: 24,
    borderRadius: 2,
  },
  loading: {
    position: 'absolute',
    bottom: 56,
    alignItems: 'center',
    gap: 12,
  },
});
