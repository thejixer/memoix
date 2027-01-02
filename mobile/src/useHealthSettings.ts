import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { defaultHealthPreferences, HealthMetric, HealthPreferences } from './dailyHealth';
import { healthAccess, HealthAccess, healthAvailability, HealthAvailability } from './healthConnect';
import {
  getHealthPreferences, getHealthStatus, subscribeHealthPreferences, subscribeHealthStatus,
  syncHealth, updateHealthPreferences,
} from './healthSync';

type Failure = 'conflict' | 'permission' | 'unavailable' | 'failed';

export function useHealthSettings() {
  const [prefs, setPrefs] = useState(defaultHealthPreferences);
  const [availability, setAvailability] = useState<HealthAvailability>();
  const [access, setAccess] = useState<HealthAccess>();
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getHealthStatus>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure>();
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++generation.current;
    try {
      const saved = await getHealthPreferences();
      const state = await getHealthStatus();
      const available = await healthAvailability();
      const checkGrants = saved.enabled && available === 'available';
      const grants = checkGrants ? await healthAccess().catch(() => undefined) : undefined;
      if (id !== generation.current) return;
      setPrefs(available === 'unsupported' ? defaultHealthPreferences : saved);
      setStatus(state);
      setAvailability(available);
      setAccess(grants);
      if (checkGrants && !grants) setError('failed');
    } catch {
      if (id === generation.current) setError('failed');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
    const unsubscribe = subscribeHealthPreferences(refresh);
    const unsubscribeStatus = subscribeHealthStatus(refresh);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => {
      generation.current++;
      unsubscribe();
      unsubscribeStatus();
      subscription.remove();
    };
  }, [refresh]));

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    setError(undefined);
    try {
      await action();
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setError(code === 'conflict' || code === 'permission' || code === 'unavailable' ? code : 'failed');
      return false;
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  const save = (changes: Partial<HealthPreferences>, request: boolean | HealthMetric = false) =>
    run(async () => {
      await updateHealthPreferences({ ...prefs, ...changes }, request);
      if (changes.enabled && !prefs.enabled) await syncHealth('manual');
    });
  return { prefs, availability, access, status, busy, error, run, save };
}
