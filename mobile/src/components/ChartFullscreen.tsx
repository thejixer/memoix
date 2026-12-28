import { useEffect, useRef, useState } from 'react';
import * as ScreenOrientation from 'expo-screen-orientation';
import Svg, { Path } from 'react-native-svg';

export function useChartFullscreen() {
  const [fullscreen, setFullscreen] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const orientationChanged = useRef(false);
  const orientationBusy = useRef(false);
  const closeRequested = useRef(false);

  useEffect(() => () => {
    if (orientationChanged.current) {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    }
  }, []);

  const closeFullscreen = async () => {
    if (orientationBusy.current) {
      closeRequested.current = true;
      return;
    }
    closeRequested.current = false;
    orientationBusy.current = true;
    try {
      if (orientationChanged.current) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        orientationChanged.current = false;
      }
    } catch {
      // The platform may refuse an orientation lock on resizable windows.
    } finally {
      orientationBusy.current = false;
      setLandscape(false);
      setFullscreen(false);
    }
  };

  const rotateFullscreen = async () => {
    if (orientationBusy.current) return;
    orientationBusy.current = true;
    try {
      const next = !landscape;
      if (next) orientationChanged.current = true;
      await ScreenOrientation.lockAsync(next
        ? ScreenOrientation.OrientationLock.LANDSCAPE
        : ScreenOrientation.OrientationLock.PORTRAIT_UP);
      orientationChanged.current = next;
      setLandscape(next);
    } catch {
      // Keep the chart usable if the device does not support orientation locks.
    } finally {
      orientationBusy.current = false;
      if (closeRequested.current) void closeFullscreen();
    }
  };

  return { fullscreen, setFullscreen, landscape, rotateFullscreen, closeFullscreen };
}

export function ChartExpandIcon({ color, collapse = false }: { color: string; collapse?: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d={collapse
        ? 'M14 4v6h6 M10 20v-6H4 M14 10l7-7 M10 14l-7 7'
        : 'M14 4h6v6 M10 20H4v-6 M20 4l-7 7 M4 20l7-7'}
        stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChartRotateIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M7 3h7v10H7z M12 17h9v5h-9z M17 5a7 7 0 0 1 4 8 M18 10l3 3 2-3"
        stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
