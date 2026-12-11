import { useEffect } from 'react';
import i18n from '../i18n';
import { audio } from '../engine/audio/AudioEngine';
import { useSettings } from '../stores/app';
import { saveDeviceSettings } from '../db/settings';
import { isTauri } from '../engine/platform';
import { detectPlatform, isMobileApp } from '../engine/platform/keyboard';

const BAR_COLORS = { dark: '#0b0f1a', light: '#f6f7fb' } as const;

/** The browser's or the window's own top bar follows the app's theme. */
function themeTopBar(theme: 'dark' | 'light'): void {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLORS[theme]);
  if (isTauri() && !isMobileApp(detectPlatform())) {
    void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().setTheme(theme)).catch(() => {});
  }
}

/** Applies the current settings to the page: theme, language, text size, motion, sound. */
export function SettingsApplier() {
  const s = useSettings();

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const theme = s.theme === 'system' ? (media.matches ? 'light' : 'dark') : s.theme;
      root.dataset.theme = theme;
      themeTopBar(theme);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [s.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--scale', String(s.textScale / 100));
    root.dataset.readable = String(s.readableFont);
    root.dataset.reduceMotion = String(s.reduceMotion);
    root.lang = s.language;
    if (i18n.language !== s.language) void i18n.changeLanguage(s.language);
    saveDeviceSettings({ language: s.language, theme: s.theme });
  }, [s.textScale, s.readableFont, s.reduceMotion, s.language, s.theme]);

  useEffect(() => {
    audio.configure({ pack: s.keySound, volumes: s.volume, muted: s.muteAll });
  }, [s.keySound, s.volume, s.muteAll]);

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return null;
}
