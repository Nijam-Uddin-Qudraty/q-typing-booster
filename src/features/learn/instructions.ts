// The instructions a learner sees before typing: Chapter 0 guide cards and each lesson's intro.
// The voice speaks only these (SPEC §11); scripts/voice-lines.ts lists them for recording.
import type { TFunction } from 'i18next';
import type { LessonDef } from '../../content/curriculum';
import { fingerName, keyName } from './lessonText';

// Chapter 0: guided lessons with no scoring (CURRICULUM §2).
export type GuideStep =
  | { kind: 'card'; text: string; icon: string; showKeyboard?: boolean; glow?: string[] }
  | { kind: 'press'; code: string; text?: string };

export function guideSteps(id: string): GuideStep[] {
  switch (id) {
    case '0.1':
      return [
        { kind: 'card', text: 'guide.sit1', icon: '🪑' },
        { kind: 'card', text: 'guide.sit2', icon: '🖥️' },
        { kind: 'card', text: 'guide.sit3', icon: '🙌' },
        { kind: 'card', text: 'guide.sit4', icon: '👀' },
      ];
    case '0.2':
      return [
        { kind: 'card', text: 'guide.bumps', icon: '☝️', showKeyboard: true, glow: ['KeyF', 'KeyJ'] },
        { kind: 'press', code: 'KeyF' },
        { kind: 'press', code: 'KeyJ' },
        {
          kind: 'card',
          text: 'guide.homeRow',
          icon: '🏠',
          showKeyboard: true,
          glow: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
        },
        ...['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'].map(
          (code): GuideStep => ({ kind: 'press', code }),
        ),
      ];
    default:
      return [
        { kind: 'card', text: 'guide.space', icon: '👍', showKeyboard: true, glow: ['Space'] },
        ...Array.from({ length: 5 }, (): GuideStep => ({ kind: 'press', code: 'Space', text: 'space' })),
      ];
  }
}

/** The instruction shown (and spoken) before a lesson starts. */
export function instructionText(lesson: LessonDef, t: TFunction): string {
  return (
    lesson.kind === 'keys'
      ? lesson.newKeys
          .map((k) => t('lesson.useFinger', { finger: fingerName(k, t), key: keyName(k, t) }))
          .join(' ')
      : lesson.kind === 'caps'
        ? t(lesson.hand === 'left' ? 'lesson.capsLeft' : lesson.hand === 'right' ? 'lesson.capsRight' : 'lesson.capsBoth')
        : lesson.kind === 'text'
          ? t(`lesson.textIntro.${lesson.variant}`)
          : t(lesson.kind === 'words' ? 'lesson.wordsIntro' : 'lesson.reviewIntro')
  );
}
