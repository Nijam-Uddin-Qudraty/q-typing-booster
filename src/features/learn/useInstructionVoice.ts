// Speaks an instruction while it is on screen (SPEC §11). Silent when the voice or all sound is off.
import { useEffect } from 'react';
import i18n from '../../i18n';
import type { TFunction } from 'i18next';
import type { Profile } from '../../db/db';
import { sayInstruction, stopVoice } from '../../engine/audio/voice';

export function useInstructionVoice(profile: Profile, id: string | null, textFor: (t: TFunction) => string): void {
  const s = profile.settings;
  const lang = s.voiceLang === 'app' ? s.language : s.voiceLang;
  const on = s.voiceOn && !s.muteAll && s.volume.voice > 0;
  const text = id ? textFor(i18n.getFixedT(lang)) : '';
  useEffect(() => {
    if (!on || !id || !text) return;
    sayInstruction(id, text, lang, s.volume.voice);
    return () => stopVoice();
  }, [on, id, text, lang, s.volume.voice]);
}
