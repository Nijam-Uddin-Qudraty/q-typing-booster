import type { TFunction } from 'i18next';
import type { LessonDef } from '../../content/curriculum';
import { charInfo } from '../../engine/typing/fingerMap';

/** How a character is shown in instructions: letters in capitals, space as "Space". */
export function keyName(ch: string, t: TFunction): string {
  if (ch === ' ') return t('keys.space');
  return /[a-z]/.test(ch) ? ch.toUpperCase() : ch;
}

export function lessonTitle(lesson: LessonDef, t: TFunction): string {
  if (lesson.kind === 'guide') return t(`lessonTitles.${lesson.id}`);
  if (lesson.kind === 'words') return t('lessonTitles.words');
  if (lesson.kind === 'review') return t('lessonTitles.review');
  if (lesson.kind === 'caps') return t(`lessonTitles.caps.${lesson.hand}`);
  if (lesson.kind === 'text') return t(`lessonTitles.text.${lesson.variant}`);
  const names = lesson.newKeys.map((k) => keyName(k, t));
  return names.length === 2 ? t('keys.and', { a: names[0], b: names[1] }) : names.join(' ');
}

export function fingerName(ch: string, t: TFunction): string {
  const info = charInfo(ch);
  return info ? t(`fingers.${info.key.finger}`) : '';
}

export function formatTime(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
