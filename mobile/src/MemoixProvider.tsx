import { createLocale, errorMessage, Language, LocaleContext, readLocalePreferences } from './locale';
import { Calendar } from './calendar';
import {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  SafeAreaView,
  StyleSheet,
  useColorScheme,
  View,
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
  const [languagePreference, setLanguageState] = useState<Language | null>(null);
  const [calendar, setCalendarState] = useState<Calendar>('gregorian');
  const language = languagePreference ?? 'en';
  const systemColorScheme = useColorScheme();
  const initialColorScheme = useRef(systemColorScheme);
  const [themePreference, setThemePreference] = useState<ThemeName | null>(null);
  const [weekStartsOn, setWeekStartsOnState] = useState(0);
  const [highlightsEnabled, setHighlightsEnabledState] = useState(true);
  const themeName = themePreference ?? (systemColorScheme === 'light' ? 'Light' : 'Dark');
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<Error | null>(null);

  const applyLocale = useCallback((saved: Awaited<ReturnType<typeof readLocalePreferences>>) => {
    setLanguageState(saved.language);
    setCalendarState(saved.calendar);
    setWeekStartsOnState(saved.weekStartsOn);
  }, []);

  const reloadLocale = useCallback(async () => {
    const saved = await readLocalePreferences(getAppSetting);
    applyLocale(saved);
    return createLocale(saved.language, saved.calendar);
  }, [applyLocale]);

  const setCalendar = useCallback(async (next: Calendar) => {
    await setAppSetting('calendar_system', next);
    setCalendarState(next);
  }, []);

  const setLanguage = useCallback(async (nextLanguage: Language) => {
    await setAppSetting('language', nextLanguage);
    setLanguageState(nextLanguage);
  }, []);

  const locale = useMemo(() => ({
    ...createLocale(language, calendar), setLanguage, setCalendar, reloadLocale,
  }), [language, calendar, setLanguage, setCalendar, reloadLocale]);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    let hideSplashTimeout: ReturnType<typeof setTimeout> | null = null;

    initializeDatabase()
      .then(async () => {
        const savedLocale = await readLocalePreferences(getAppSetting);
        const savedTheme = await getAppSetting('theme');
        const savedHighlightsEnabled = await getAppSetting('highlights_enabled');
        if (active) {
          applyLocale(savedLocale);
          setHighlightsEnabledState(savedHighlightsEnabled !== '0');
          const initialTheme = isThemeName(savedTheme)
            ? savedTheme
            : initialColorScheme.current === 'light' ? 'Light' : 'Dark';
          if (isThemeName(savedTheme)) setThemePreference(savedTheme);
          void DynamicLauncherIcon?.setTheme(initialTheme).catch(() => undefined);
        }
      })
      .catch(error => {
        if (active) {
          setFailure(error instanceof Error ? error : new Error(String(error)));
        }
      })
      .finally(() => {
        if (!active) return;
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
  }, [applyLocale]);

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

  const fontFamily = locale.direction === 'rtl' ? undefined : font;
  const themeContext = {
    theme: { ...themes[themeName], font: fontFamily, fontBold: fontFamily },
    themeName,
    setTheme,
    weekStartsOn,
    setWeekStartsOn,
    highlightsEnabled,
    setHighlightsEnabled,
  };

  return (
    <LocaleContext.Provider value={locale}>
      <ThemeContext.Provider value={themeContext}>
        <View style={[styles.root, { direction: locale.direction, backgroundColor: themeContext.theme.background }]}>
          {loading ? (
            <StartupSplash showCopy={languagePreference !== null} />
          ) : failure ? (
            <SafeAreaView style={styles.centered}>
              <AppText bold style={[styles.error, { color: themeContext.theme.danger }]}>{locale.t('startup.databaseError')}</AppText>
              <AppText>{errorMessage(failure, locale.t)}</AppText>
              <AppText muted>{locale.t('startup.databaseRecovery')}</AppText>
            </SafeAreaView>
          ) : (
            <AppLockProvider>{children}</AppLockProvider>
          )}
        </View>
      </ThemeContext.Provider>
    </LocaleContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  error: { fontSize: 16 },
});
