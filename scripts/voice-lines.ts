// Lists every instruction the app speaks, in English and Bangla, for recording the owner's voice.
// Run: npm run voice:lines  →  voice-src/lines-en.tsv and voice-src/lines-bn.tsv (id <TAB> text).
// Save each recording as voice-src/<lang>/<id>.wav (or .mp3/.m4a), then run: npm run voice:build
import { mkdirSync, writeFileSync } from 'node:fs';
import i18next from 'i18next';
import en from '../src/i18n/en.json';
import bn from '../src/i18n/bn.json';
import { ALL_LESSONS } from '../src/content/curriculum';
import { guideSteps, instructionText } from '../src/features/learn/instructions';

await i18next.init({ resources: { en: { translation: en }, bn: { translation: bn } }, lng: 'en', interpolation: { escapeValue: false } });

mkdirSync('voice-src', { recursive: true });
for (const lang of ['en', 'bn'] as const) {
  const t = i18next.getFixedT(lang);
  const lines = new Map<string, string>();
  for (const lesson of ALL_LESSONS) {
    if (lesson.kind === 'guide') {
      for (const step of guideSteps(lesson.id)) if (step.kind === 'card') lines.set(step.text, t(step.text));
    } else {
      lines.set(`lesson.${lesson.id}`, instructionText(lesson, t));
    }
  }
  const tsv = [...lines].map(([id, text]) => `${id}\t${text.replace(/\s+/g, ' ')}`).join('\n');
  writeFileSync(`voice-src/lines-${lang}.tsv`, `${tsv}\n`);
  console.log(`${lang}: ${lines.size} lines → voice-src/lines-${lang}.tsv`);
}
