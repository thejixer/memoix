import {
  ReactNode,
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  SafeAreaView,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { getAppSetting, initializeDatabase, setAppSetting } from './database';
import { AppText } from './components/ui';
import StartupSplash from './components/StartupSplash';
import { AppLockProvider } from './AppLockProvider';
import { font, isThemeName, ThemeContext, ThemeName, themes } from './theme';
import { requireOptionalNativeModule } from 'expo-modules-core';

const MINIMUM_SPLASH_DURATION_MS = 1000;
const DynamicLauncherIcon = requireOptionalNativeModule<{ setTheme: (theme: string) => Promise<void> }>(
  'DynamicLauncherIcon',
);

export function MemoixProvider({ children }: { children: ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [themePreference, setThemePreference] = useState<ThemeName | null>(null);
  const [weekStartsOn, setWeekStartsOnState] = useState(0);
  const [highlightsEnabled, setHighlightsEnabledState] = useState(true);
  const themeName = themePreference ?? (systemColorScheme === 'light' ? 'Light' : 'Dark');
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    let hideSplashTimeout: ReturnType<typeof setTimeout> | null = null;

    initializeDatabase()
      .then(async () => {
        const savedTheme = await getAppSetting('theme');
        const savedWeekStart = await getAppSetting('week_starts_on');
        const savedHighlightsEnabled = await getAppSetting('highlights_enabled');
        if (active) {
          setHighlightsEnabledState(savedHighlightsEnabled !== '0');
          const parsedWeekStart = Number(savedWeekStart);
          if (Number.isInteger(parsedWeekStart) && parsedWeekStart >= 0 && parsedWeekStart <= 6) {
            setWeekStartsOnState(parsedWeekStart);
          }
          const initialTheme = isThemeName(savedTheme)
            ? savedTheme
            : systemColorScheme === 'light' ? 'Light' : 'Dark';
          if (isThemeName(savedTheme)) setThemePreference(savedTheme);
          void DynamicLauncherIcon?.setTheme(initialTheme).catch(() => undefined);
        }
      })
      .catch(error => {
        if (active) {
          setFailure(error instanceof Error ? error.message : String(error));
        }
      })
      .finally(() => {
        const remainingSplashTime = Math.max(
          0,
          MINIMUM_SPLASH_DURATION_MS - (Date.now() - startedAt),
        );
        hideSplashTimeout = setTimeout(() => {
          if (active) setLoading(false);
        }, remainingSplashTime);
      });

    return () => {
      active = false;
      if (hideSplashTimeout) clearTimeout(hideSplashTimeout);
    };
  }, []);

  const setTheme = useCallback(async (nextTheme: ThemeName) => {
    await setAppSetting('theme', nextTheme);
    setThemePreference(nextTheme);
    await DynamicLauncherIcon?.setTheme(nextTheme).catch(() => undefined);
  }, []);

  const setWeekStartsOn = useCallback(async (day: number) => {
    await setAppSetting('week_starts_on', String(day));
    setWeekStartsOnState(day);
  }, []);

  const setHighlightsEnabled = useCallback(async (enabled: boolean) => {
    await setAppSetting('highlights_enabled', enabled ? '1' : '0');
    setHighlightsEnabledState(enabled);
  }, []);

  const themeContext = {
    theme: { ...themes[themeName], font, fontBold: font },
    themeName,
    setTheme,
    weekStartsOn,
    setWeekStartsOn,
    highlightsEnabled,
    setHighlightsEnabled,
  };

  if (loading) {
    return (
      <ThemeContext.Provider value={themeContext}>
        <StartupSplash />
      </ThemeContext.Provider>
    );
  }

  if (failure) {
    return (
      <ThemeContext.Provider value={themeContext}>
        <SafeAreaView style={[styles.centered, { backgroundColor: themeContext.theme.background }]}>
          <AppText bold style={[styles.error, { color: themeContext.theme.danger }]}>DATABASE ERROR</AppText>
          <AppText>{failure}</AppText>
          <AppText muted>Restart the app after resolving the local storage issue.</AppText>
        </SafeAreaView>
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={themeContext}>
      <AppLockProvider>{children}</AppLockProvider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  error: { fontSize: 16 },
});
