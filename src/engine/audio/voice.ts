// Spoken instructions (SPEC §11). Uses the device's own text-to-speech (speechSynthesis), so nothing
// is downloaded or sent anywhere. When no voice exists for the language, callers show text only.

export type VoiceLangCode = 'en' | 'bn';

function voiceFor(lang: VoiceLangCode): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang.toLowerCase().startsWith(lang));
}

export function canSpeak(lang: VoiceLangCode): boolean {
  return !!voiceFor(lang);
}

/** Speaks a text. Returns false when this device has no voice for the language. */
export function speak(text: string, lang: VoiceLangCode, volume: number): boolean {
  const voice = voiceFor(lang);
  if (!voice || volume <= 0) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.volume = Math.min(1, volume / 100);
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
