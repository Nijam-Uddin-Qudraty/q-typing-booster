import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import bn from './bn.json';
import { loadDeviceSettings } from '../db/settings';

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, bn: { translation: bn } },
  lng: loadDeviceSettings().language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  // No promotional console message (CLAUDE.md: no ads).
  showSupportNotice: false,
  returnNull: false,
});

export default i18n;
