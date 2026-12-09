import type { Language, Settings, ThemeChoice } from './db';

const DEVICE_KEY = 'qtb.device';

/** Language and theme used before a profile is chosen (stored on this device). */
export interface DeviceSettings {
  language: Language;
  theme: ThemeChoice;
}

function guessLanguage(): Language {
  try {
    return navigator.language.toLowerCase().startsWith('bn') ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function loadDeviceSettings(): DeviceSettings {
  const fallback: DeviceSettings = { language: guessLanguage(), theme: 'system' };
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DeviceSettings>;
    return {
      language: parsed.language === 'bn' || parsed.language === 'en' ? parsed.language : fallback.language,
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : 'system',
    };
  } catch {
    return fallback;
  }
}

export function saveDeviceSettings(s: DeviceSettings): void {
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(s));
  } catch {
    // Private mode or blocked storage: the app still works with defaults.
  }
}

export function defaultSettings(device: DeviceSettings = loadDeviceSettings()): Settings {
  return {
    language: device.language,
    theme: device.theme,
    textScale: 100,
    readableFont: false,
    reduceMotion: false,
    hints: 'auto',
    keySound: 'normal',
    skin: 'classic',
    volume: { keys: 70, effects: 70, music: 30, voice: 90 },
    muteAll: false,
    voiceOn: true,
    voiceLang: 'app',
    raceFingerHint: true,
    engineSound: true,
    lessonMusic: false,
    roomName: '',
    port: 7420,
    updateCheck: true,
  };
}

/** Fills in settings added in newer versions. */
export function withDefaults(s: Partial<Settings> | undefined): Settings {
  const d = defaultSettings();
  return { ...d, ...s, volume: { ...d.volume, ...s?.volume } };
}
