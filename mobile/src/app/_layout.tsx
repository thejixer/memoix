import '../healthTask';
import { useHealthSchedule } from '../useHealthSchedule';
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
  useHealthSchedule();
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
