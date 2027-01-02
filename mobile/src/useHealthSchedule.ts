import { useEffect } from 'react';
import { AppState } from 'react-native';
import { reconcileHealthSchedule, subscribeHealthPreferences, syncHealth } from './healthSync';

export function useHealthSchedule() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let active = AppState.currentState === 'active' || AppState.currentState === null;
    let generation = 0;
    const refresh = async (checkNow: boolean) => {
      const current = ++generation;
      if (timer) clearInterval(timer);
      timer = undefined;
      if (!active) return;
      const ready = await reconcileHealthSchedule();
      if (current !== generation || !active || !ready) return;
      const run = () => { void syncHealth('scheduled').catch(() => undefined); };
      if (checkNow) run();
      timer = setInterval(run, 15 * 60 * 1000);
    };
    const update = (checkNow = true) => { void refresh(checkNow).catch(() => undefined); };
    update();
    // Enabling runs a manual import. Avoid immediately replacing its detailed report.
    const unsubscribe = subscribeHealthPreferences(() => update(false));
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
}
