import { useSyncExternalStore } from 'react';
import { Keyboard } from 'react-native';

function subscribeToKeyboard(update: () => void) {
  const show = Keyboard.addListener('keyboardDidShow', update);
  const hide = Keyboard.addListener('keyboardDidHide', update);
  return () => {
    show.remove();
    hide.remove();
  };
}

export function useKeyboardOpen() {
  return useSyncExternalStore(subscribeToKeyboard, () => Keyboard.isVisible(), () => false);
}
