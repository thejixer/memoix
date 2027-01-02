import '../healthTask';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { getHealthPreferences, reconcileHealthSchedule, subscribeHealthPreferences, syncHealth } from '../healthSync';
import { LocaleProvider, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MemoixProvider } from '../MemoixProvider';
import { useLocale } from '../locale';
import { useTheme } from '../theme';

export default function RootLayout() {
  return (
    <MemoixProvider>
      <RootNavigator />
    </MemoixProvider>
  );
}

function RootNavigator() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let active = AppState.currentState === 'active' || AppState.currentState === null;
    let generation = 0;
    const refresh = async () => {
      const current = ++generation;
      if (timer) clearInterval(timer);
      timer = undefined;
      if (!active) return;
      const prefs = await getHealthPreferences();
      if (current !== generation) return;
      await reconcileHealthSchedule();
      if (current !== generation || !active || !prefs.enabled) return;
      const run = () => { void syncHealth('scheduled').catch(() => undefined); };
      run();
      timer = setInterval(run, 15 * 60 * 1000);
    };
    const update = () => { void refresh().catch(() => undefined); };
    update();
    const unsubscribe = subscribeHealthPreferences(update);
    const subscription = AppState.addEventListener('change', state => {
      active = state === 'active';
      update();
    });
    return () => {
      generation++;
      if (timer) clearInterval(timer);
      unsubscribe();
      subscription.remove();
    };
  }, []);
  const { theme } = useTheme();
  const { direction } = useLocale();
  return (
    <LocaleProvider direction={direction}>
      <StatusBar style={theme.statusBar} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="memory-editor" options={{ presentation: 'modal' }} />
        <Stack.Screen name="person-editor" />
        <Stack.Screen name="tag-editor" />
        <Stack.Screen name="place-editor" />
        <Stack.Screen name="health-privacy" />
      </Stack>
    </LocaleProvider>
  );
}
