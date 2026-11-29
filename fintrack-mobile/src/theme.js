// src/theme.js
//
// Couleurs clair/sombre avec préférence persistante : clair, sombre ou système.

import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export const palettes = {
  light: {
    bg: '#f4f6f8',
    card: '#ffffff',
    text: '#0f172a',
    muted: '#64748b',
    border: '#e2e8f0',
    primary: '#059669',
    primaryText: '#ffffff',
    income: '#059669',
    expense: '#dc2626',
    warn: '#d97706',
    danger: '#dc2626',
    inputBg: '#f8fafc',
  },
  dark: {
    bg: '#09090b',
    card: '#18181b',
    text: '#fafafa',
    muted: '#a1a1aa',
    border: '#27272a',
    primary: '#10b981',
    primaryText: '#04130e',
    income: '#34d399',
    expense: '#f87171',
    warn: '#fbbf24',
    danger: '#f87171',
    inputBg: '#18181b',
  },
};

export const radius = 14;

const THEME_KEY = 'fintrack_theme';

export const useThemeStore = create((set) => ({
  mode: 'system',
  initialized: false,

  initialize: async () => {
    try {
      const saved = await SecureStore.getItemAsync(THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ mode: saved, initialized: true });
      } else {
        set({ initialized: true });
      }
    } catch {
      set({ initialized: true });
    }
  },

  setMode: async (mode) => {
    if (!['light', 'dark', 'system'].includes(mode)) return;
    await SecureStore.setItemAsync(THEME_KEY, mode);
    set({ mode });
  },
}));

export function useTheme() {
  const systemScheme = useColorScheme();
  const mode = useThemeStore((state) => state.mode);
  const initialized = useThemeStore((state) => state.initialized);
  const initialize = useThemeStore((state) => state.initialize);

  useEffect(() => {
    if (!initialized) initialize();
  }, [initialized, initialize]);

  const dark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  return { dark, mode, c: dark ? palettes.dark : palettes.light };
}
