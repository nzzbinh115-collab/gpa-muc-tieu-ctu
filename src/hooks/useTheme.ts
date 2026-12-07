import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocalStorage } from './useLocalStorage';

export type ThemeMode = 'system' | 'light' | 'dark';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useTheme() {
  const [themeMode, setThemeMode] = useLocalStorage<ThemeMode>(
    'ctu_gpa_theme',
    'system'
  );
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0e1012' : '#ffffff');
    }

    if (Capacitor.isNativePlatform()) {
      // Capacitor StatusBar: Style.Dark = light icons on dark background; Style.Light = dark icons on light background
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: isDark ? '#0E1012' : '#FFFFFF' }).catch(
        () => {}
      );
    }
  }, [isDark]);

  const toggleLightDark = () => {
    setThemeMode(isDark ? 'light' : 'dark');
  };

  return {
    themeMode,
    setThemeMode,
    isDark,
    toggleLightDark,
  };
}
