import { useLocale } from '../locale';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { AppText, Button } from './ui';
import { useTheme } from '../theme';

export default function AppLockGate({
  mode,
  busy = false,
  error,
  onUnlock,
}: {
  mode: 'loading' | 'locked' | 'error';
  busy?: boolean;
  error?: string | null;
  onUnlock?: () => void;
}) {
  const { direction, t } = useLocale();
  const { theme } = useTheme();
  const isLoading = mode === 'loading';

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
          {t('common.tagline')}
        </Text>
      </View>

      <View style={styles.content}>
        {isLoading ? (
          <>
            <ActivityIndicator color={theme.green} />
            <AppText accent>{t('lock.securing')}</AppText>
          </>
        ) : (
          <>
            <AppText bold accent style={styles.lockedTitle}>
              {mode === 'error' ? t('lock.privacy') : t('lock.locked')}
            </AppText>
            <AppText muted style={styles.message}>
              {mode === 'error'
                ? t('lock.verifyFailed')
                : t('lock.authenticate')}
            </AppText>
            {error ? <AppText style={[styles.error, { color: theme.danger }]}>{error}</AppText> : null}
            <Button
              title={busy ? t('common.wait') : mode === 'error' ? t('common.retry') : t('lock.unlock')}
              onPress={onUnlock ?? (() => undefined)}
              disabled={busy}
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  terminalSquare: { borderRadius: 0 },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { alignItems: 'center' },
  markFrame: {
    width: 176,
    height: 176,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 48,
    borderWidth: 1,
  },
  mark: { width: '100%', height: '100%' },
  wordmark: { marginTop: 22, fontSize: 44, fontWeight: '700', letterSpacing: -3, lineHeight: 52 },
  tagline: { marginTop: 10, fontSize: 9, fontWeight: '600', letterSpacing: 2 },
  content: { width: '100%', maxWidth: 340, alignItems: 'center', gap: 14, marginTop: 36 },
  lockedTitle: { fontSize: 16, letterSpacing: 1 },
  message: { textAlign: 'center' },
  error: { textAlign: 'center', fontSize: 11 },
});
