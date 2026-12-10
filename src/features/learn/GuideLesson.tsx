import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { nextLesson, type LessonDef } from '../../content/curriculum';
import type { Profile } from '../../db/db';
import { saveLessonOutcome } from '../../db/profiles';
import { audio } from '../../engine/audio/AudioEngine';
import { KEY_BY_CODE } from '../../engine/typing/fingerMap';
import { useKeys } from '../../engine/typing/useKeys';
import { Button, ProgressBar } from '../../ui/kit';
import { KeyboardView } from './KeyboardView';
import { fingerName, keyName, lessonTitle } from './lessonText';

// Chapter 0: guided lessons with no scoring (CURRICULUM §2).
type GuideStep =
  | { kind: 'card'; text: string; icon: string; showKeyboard?: boolean; glow?: string[] }
  | { kind: 'press'; code: string; text?: string };

function guideSteps(id: string): GuideStep[] {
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

export function GuideLesson({ lesson, profile }: { lesson: LessonDef; profile: Profile }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const steps = useMemo(() => guideSteps(lesson.id), [lesson.id]);
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const step = steps[i];
  // Refs, so two very fast key presses each move one step (the handler may not have re-rendered yet).
  const iRef = useRef(0);
  const doneRef = useRef(false);

  const advance = async () => {
    const cur = iRef.current;
    if (cur + 1 < steps.length) {
      iRef.current = cur + 1;
      setI(cur + 1);
      return;
    }
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    audio.effect('complete');
    await saveLessonOutcome(profile, { lessonId: lesson.id, stars: 0, acc: 100, wpm: 0, passed: true });
  };

  const { pressed } = useKeys({
    onDown: (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape') return navigate('/learn');
      if (e.key.length === 1) e.preventDefault();
      const step = steps[iRef.current];
      if (doneRef.current || !step) return;
      if (step.kind === 'card') {
        if (e.code === 'Space' || e.key === 'Enter') {
          audio.effect('click');
          void advance();
        }
        return;
      }
      // Match the physical key; fall back to the character for keyboards that send no key code.
      const want = KEY_BY_CODE[step.code]!.base;
      const noCode = !e.code || e.code === 'Unidentified';
      if (e.code === step.code || (noCode && e.key.toLowerCase() === want)) {
        audio.key(step.code === 'Space' ? 'space' : 'letter');
        void advance();
      } else if (e.key.length === 1) {
        audio.effect('error');
        setWrong(e.code);
        window.setTimeout(() => setWrong(null), 350);
      }
    },
  });

  const next = nextLesson(lesson.id);
  const spacesLeft = steps.slice(i).filter((s) => s.kind === 'press' && s.code === 'Space').length;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-4 px-4 py-4">
      <header className="flex items-center gap-3">
        <Button variant="ghost" onClick={() => navigate('/learn')} aria-label={t('common.back')}>
          ←
        </Button>
        <h1 className="flex-1 text-lg font-bold">
          {lesson.id} · {lessonTitle(lesson, t)}
        </h1>
      </header>
      <ProgressBar value={done ? 1 : i / steps.length} />

      <div className="flex min-h-56 flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface/70 p-6 text-center">
        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4" data-testid="lesson-result">
              <p className="text-5xl">🎉</p>
              <p className="text-2xl font-bold">{t('guide.done')}</p>
              <div className="flex justify-center gap-3">
                <Button onClick={() => navigate('/learn')}>{t('result.map')}</Button>
                {next && (
                  <Button variant="primary" autoFocus onClick={() => navigate(`/learn/${next.id}`)} data-testid="next-lesson">
                    {t('result.next')} →
                  </Button>
                )}
              </div>
            </motion.div>
          ) : step?.kind === 'card' ? (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-4">
              <p className="text-6xl" aria-hidden="true">
                {step.icon}
              </p>
              <p className="max-w-xl text-2xl font-semibold">{t(step.text)}</p>
              <p className="text-muted" data-testid="press-to-start" data-key=" ">
                ⎵ {t('guide.pressSpaceNext')}
              </p>
            </motion.div>
          ) : step ? (
            <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
              <p className="text-2xl font-semibold" data-testid="guide-press" data-code={step.code}>
                {step.code === 'Space'
                  ? t('guide.spaceLeft', { count: spacesLeft })
                  : t('guide.pressKey', {
                      key: keyName(KEY_BY_CODE[step.code]!.base, t),
                      finger: fingerName(KEY_BY_CODE[step.code]!.base, t),
                    })}
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {(!step || step.kind === 'press' || step.showKeyboard) && !done && (
        <KeyboardView
          className="mx-auto w-full max-w-4xl"
          pressed={pressed}
          targets={step?.kind === 'press' ? [step.code] : (step?.glow ?? [])}
          wrongCode={wrong}
          hint="full"
          pointTo={step?.kind === 'press' ? [step.code] : step?.glow?.length === 2 ? step.glow : []}
          showBumps
        />
      )}
    </div>
  );
}
