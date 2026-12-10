import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { KeyboardGate } from '../keyboard/KeyboardGate';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { COMBO_MILESTONES, HINTS } from '../../config/game';
import { chapterOf, findLesson, focusKeys as focusKeysOf, nextLesson, type LessonDef } from '../../content/curriculum';
import { db, type KeyStatRow, type Profile } from '../../db/db';
import { addKeyStats, addSession, saveLessonOutcome, updateSettings, weakKeys } from '../../db/profiles';
import { audio } from '../../engine/audio/AudioEngine';
import { buildLessonSteps, type LessonStep } from '../../engine/curriculum/lessonPlan';
import { charInfo, requiredShift } from '../../engine/typing/fingerMap';
import { starsFor } from '../../engine/typing/metrics';
import { mergeKeyStats, TypingSession } from '../../engine/typing/TypingSession';
import { useKeys } from '../../engine/typing/useKeys';
import { useProfile } from '../../stores/app';
import { Button, ProgressBar } from '../../ui/kit';
import { addToReview, dueKeys } from '../../db/learning';
import { unlocksAfterLesson, type NewUnlock } from '../../db/unlocks';
import { GiftBox } from '../rewards/GiftBox';
import { ShiftDemo } from './ShiftDemo';
import { GuideLesson } from './GuideLesson';
import { KeyboardView, type HintLevel } from './KeyboardView';
import { fingerName, keyName, lessonTitle } from './lessonText';
import { LessonResult, type ResultData } from './LessonResult';
import { TextLine } from './TextLine';

export default function LessonRoute() {
  const { lessonId = '' } = useParams();
  const profile = useProfile();
  const navigate = useNavigate();
  const lesson = findLesson(lessonId);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!lesson || !chapterOf(lesson).available) navigate('/learn', { replace: true });
  }, [lesson, navigate]);

  if (!lesson || !profile) return null;
  const restart = () => setRun((r) => r + 1);
  if (lesson.kind === 'guide') return <GuideLesson key={`${lesson.id}-${run}`} lesson={lesson} profile={profile} />;
  return <TypingLesson key={`${lesson.id}-${run}`} lesson={lesson} profile={profile} onRestart={restart} />;
}

interface Setup {
  steps: LessonStep[];
  stats: Record<string, KeyStatRow>;
}

function TypingLesson({ lesson, profile, onRestart }: { lesson: LessonDef; profile: Profile; onRestart: () => void }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const profileId = profile.id;
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [weak, rows, due] = await Promise.all([
        weakKeys(profileId),
        db.keyStats.where('profileId').equals(profileId).toArray(),
        dueKeys(profileId),
      ]);
      // Keys due for review show up more in the warm-up (SPEC §5.7).
      for (const c of due) weak[c] = Math.max(weak[c] ?? 0, 0.8);
      if (alive) setSetup({ steps: buildLessonSteps(lesson, weak), stats: Object.fromEntries(rows.map((r) => [r.char, r])) });
    })();
    return () => {
      alive = false;
    };
  }, [lesson, profileId]);
  if (!setup) return null;
  return <LessonRun lesson={lesson} profile={profile} setup={setup} onRestart={onRestart} />;
}

type Phase = 'intro' | 'typing' | 'between' | 'saving' | 'result';

function LessonRun({
  lesson,
  profile,
  setup,
  onRestart,
}: {
  lesson: LessonDef;
  profile: Profile;
  setup: Setup;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = profile.settings;
  const chapter = chapterOf(lesson);
  const { steps } = setup;
  const sessions = useRef(
    steps.map((s) => new TypingSession(s.text, { strictShift: chapter.id === 5 })),
  );
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [caps, setCaps] = useState(false);
  const [wrongCode, setWrongCode] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [introStage, setIntroStage] = useState(0);
  const [result, setResult] = useState<ResultData | null>(null);
  const [gifts, setGifts] = useState<NewUnlock[]>([]);
  const [demo, setDemo] = useState<string | null>(null);
  const tipShown = useRef(false);
  const combo = useRef(0);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const session = sessions.current[stepIndex]!;
  const step = steps[stepIndex]!;
  // Up to 4 new keys pop up one by one; more are shown together.
  const introKeys =
    lesson.kind === 'keys' ? (lesson.newKeys.length > 4 ? [lesson.newKeys.join(' ')] : lesson.newKeys) : [];
  const startChar = lesson.kind === 'keys' ? lesson.newKeys[0]! : ' ';
  const demoChar = lesson.kind === 'caps' ? (lesson.hand === 'right' ? 'J' : 'F') : undefined;
  const showingIntroKey = phase === 'intro' && introStage < introKeys.length ? introKeys[introStage] : undefined;

  // Intro: each new key pops up from the keyboard, then "Press X to start".
  useEffect(() => {
    if (phase !== 'intro' || introStage >= introKeys.length) return;
    const id = window.setTimeout(() => setIntroStage((s) => s + 1), settings.reduceMotion ? 1500 : 2400);
    return () => window.clearTimeout(id);
  }, [phase, introStage, introKeys.length, settings.reduceMotion]);

  const flash = (msg: string, ms = 1400) => {
    setToast(msg);
    later(() => setToast((cur) => (cur === msg ? null : cur)), ms);
  };

  const pause = () => {
    if (phase !== 'typing' || paused) return;
    session.pause(performance.now());
    setPaused(true);
  };
  const resume = () => {
    session.resume(performance.now());
    setPaused(false);
  };

  const finish = async () => {
    setPhase('saving');
    const all = sessions.current;
    const check = all[all.length - 1]!;
    const acc = check.accuracy ?? 0;
    const speed = check.wpm ?? 0;
    const stars = starsFor(acc, speed, chapter.goalWpm);
    const passed = stars > 0;
    const merged = mergeKeyStats(all);
    const saved = await saveLessonOutcome(profile, { lessonId: lesson.id, stars, acc, wpm: speed, passed });
    await addKeyStats(profile.id, merged);
    const totalMs = all.reduce((sum, s) => sum + s.elapsedMs, 0);
    const shifted = all.reduce((sum, s) => sum + s.shiftedTotal, 0);
    await addSession({
      profileId: profile.id,
      mode: 'lesson',
      refId: lesson.id,
      startedAt: Date.now() - totalMs,
      durationMs: totalMs,
      wpm: speed,
      acc,
      wrongShiftPct: shifted ? Math.round((all.reduce((s, x) => s + x.wrongShift, 0) / shifted) * 100) : 0,
      xpGained: saved.xpGained,
    });
    const hardest = Object.entries(merged)
      .filter(([ch, s]) => s.errors > 0 && ch !== ' ')
      .sort((a, b) => b[1].errors / b[1].attempts - a[1].errors / a[1].attempts)[0]?.[0];
    const lessons = chapter.lessons;
    const chapterDone = passed && lessons[lessons.length - 1]?.id === lesson.id;
    if (passed && lesson.newKeys.length) await addToReview(profile.id, lesson.newKeys);
    const newGifts = await unlocksAfterLesson(profile.id, {
      lesson,
      passed,
      acc,
      wpm: speed,
      checkWrongShift: check.wrongShift,
      chapterDone,
    });
    if (newGifts.length) setGifts(newGifts);
    audio.effect(passed ? 'complete' : 'fail');
    setResult({
      stars,
      acc,
      wpm: speed,
      timeMs: totalMs,
      hardest,
      xp: saved.xpGained,
      passed,
      failsInRow: saved.progress.failsInRow,
      chapterDone: chapterDone ? chapter.id : null,
    });
    setPhase('result');
  };

  const stepComplete = () => {
    if (stepIndex === steps.length - 1) {
      void finish();
      return;
    }
    audio.effect('step');
    setPhase('between');
    later(() => {
      setStepIndex((i) => i + 1);
      setPhase('typing');
    }, 1300);
  };

  const { pressed, shift } = useKeys({
    onBlur: pause,
    onDown: (e) => {
      if (phase === 'result' || phase === 'saving') {
        if (e.key === 'Escape') navigate('/learn');
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const printable = e.key.length === 1;
      if (printable || e.key === 'Backspace' || e.key === 'Tab') e.preventDefault();
      if (e.key === 'Escape') {
        if (paused) resume();
        else pause();
        return;
      }
      if (paused) {
        if (!e.repeat) resume();
        return;
      }
      if (phase === 'intro') {
        if (printable && !e.repeat && e.key === startChar) {
          audio.key(startChar === ' ' ? 'space' : 'letter');
          setPhase('typing');
        }
        return;
      }
      if (phase !== 'typing' || e.repeat || e.isComposing || !printable) return;
      if (e.getModifierState('CapsLock')) {
        setCaps(true);
        return;
      }
      if (caps) setCaps(false);

      const res = session.input(e.key, shift(), performance.now());
      if (res.kind === 'correct') {
        audio.key(e.key === ' ' ? 'space' : 'letter');
        combo.current++;
        const i = COMBO_MILESTONES.indexOf(combo.current as (typeof COMBO_MILESTONES)[number]);
        if (i >= 0) {
          audio.effect('combo');
          flash(t(['lesson.nice', 'lesson.great', 'lesson.amazing'][i]!));
        }
        // Outside Chapter 5 a wrong-side Shift is accepted, with a tip at most once per lesson.
        if (res.wrongShiftTip && !tipShown.current) {
          tipShown.current = true;
          setNotice(requiredShift(e.key) === 'right' ? t('lesson.useRightShift') : t('lesson.useLeftShift'));
        }
        if (res.done) stepComplete();
      } else if (res.kind === 'wrong') {
        audio.effect('error');
        combo.current = 0;
        setWrongCode(e.code);
        later(() => setWrongCode((c) => (c === e.code ? null : c)), 350);
        setShake((s) => s + 1);
        if (res.reason === 'wrongShift' || res.reason === 'noShift') {
          setNotice(requiredShift(res.expected) === 'right' ? t('lesson.useRightShift') : t('lesson.useLeftShift'));
        }
        if (res.reason === 'noShift') {
          // Shift forgotten: play the hold animation once.
          setDemo(res.expected);
          later(() => setDemo(null), 3600);
        }
      }
      rerender();
    },
  });

  // What the keyboard should show for the next character.
  const expected = phase === 'intro' ? (showingIntroKey ?? startChar) : session.expected;
  const view = useMemo(() => {
    const ch = expected ?? ' ';
    const info = charInfo(ch);
    const needShift = requiredShift(ch);
    const targets = info ? [info.key.code] : [];
    const shiftCode = needShift ? (needShift === 'left' ? 'ShiftLeft' : 'ShiftRight') : null;
    if (shiftCode) targets.push(shiftCode);
    return { ch, targets, shiftCode };
  }, [expected]);

  const hint: HintLevel = (() => {
    if (phase === 'intro') return 'full';
    if (settings.hints === 'always') return 'full';
    if (settings.hints === 'never') return 'none';
    if (session.wrongInRow >= HINTS.wrongPressesForHint) return 'full';
    const s = setup.stats[view.ch.toLowerCase()];
    if (!s || s.attempts < HINTS.minAttemptsForFade) return 'full';
    const acc = ((s.attempts - s.errors) / s.attempts) * 100;
    if (acc < HINTS.glowOnlyAccuracy) return 'full';
    if (acc < HINTS.noHintAccuracy || s.attempts < HINTS.noHintMinAttempts) return 'glow';
    return 'none';
  })();

  // Shifted characters: the needed Shift shows as held down (ring + HOLD) while the hint is on.
  const heldCodes = view.shiftCode && hint !== 'none' && !pressed.has(view.shiftCode) ? [view.shiftCode] : [];
  const totalChars = steps.reduce((sum, s) => sum + s.text.length, 0);
  const doneChars = sessions.current.reduce((sum, s) => sum + s.index, 0);

  if (phase === 'result' && result) {
    const next = nextLesson(lesson.id);
    return (
      <>
      {gifts.length > 0 && (
        <GiftBox profileId={profile.id} items={gifts} reduceMotion={settings.reduceMotion} onClose={() => setGifts([])} />
      )}
      <LessonResult
        result={result}
        lesson={lesson}
        onNext={next ? () => navigate(`/learn/${next.id}`) : undefined}
        onRepeat={onRestart}
        onMap={() => navigate('/learn')}
        onPracticeWeak={() => navigate('/practice/weak')}
        onContinueAnyway={
          next
            ? async () => {
                await addToReview(profile.id, focusKeysOf(lesson), true);
                await saveLessonOutcome(profile, {
                  lessonId: lesson.id,
                  stars: 0,
                  acc: result.acc,
                  wpm: result.wpm,
                  passed: false,
                  continueAnyway: true,
                });
                navigate(`/learn/${next.id}`);
              }
            : undefined
        }
      />
      </>
    );
  }

  const instruction =
    lesson.kind === 'keys'
      ? lesson.newKeys
          .map((k) => t('lesson.useFinger', { finger: fingerName(k, t), key: keyName(k, t) }))
          .join(' ')
      : lesson.kind === 'caps'
        ? t(lesson.hand === 'left' ? 'lesson.capsLeft' : lesson.hand === 'right' ? 'lesson.capsRight' : 'lesson.capsBoth')
        : lesson.kind === 'text'
          ? t(`lesson.textIntro.${lesson.variant}`)
          : t(lesson.kind === 'words' ? 'lesson.wordsIntro' : 'lesson.reviewIntro');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-3 px-4 py-3">
      <KeyboardGate />
      {/* Top bar: always shows WPM and accuracy */}
      <header className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={() => navigate('/learn')} aria-label={t('common.back')}>
          ←
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">
            {t('chapters.label', { n: chapter.id })} · {lesson.id}
          </p>
          <h1 className="truncate text-lg font-bold">{lessonTitle(lesson, t)}</h1>
        </div>
        {/* On phones the numbers go to their own row so the title has room. */}
        <div className="order-last flex w-full gap-3 sm:order-none sm:w-auto">
          <Stat label={t('lesson.wpm')} value={session.wpm ?? '—'} />
          <Stat label={t('lesson.acc')} value={session.accuracy === null ? '—' : `${session.accuracy}%`} />
        </div>
        <Button
          variant="ghost"
          onClick={() => void updateSettings(profile.id, { muteAll: !settings.muteAll })}
          aria-label={t('settings.muteAll')}
          aria-pressed={settings.muteAll}
        >
          {settings.muteAll ? '🔇' : '🔊'}
        </Button>
      </header>
      <ProgressBar value={doneChars / totalChars} />

      {/* Steps */}
      <ol className="flex flex-wrap gap-2 text-sm">
        {steps.map((s, i) => (
          <li
            key={i}
            className={`rounded-full border px-3 py-1 ${
              i === stepIndex
                ? 'border-accent bg-accent/15 font-semibold'
                : i < stepIndex
                  ? 'border-border text-success'
                  : 'border-border text-muted'
            }`}
          >
            {i < stepIndex ? '✓ ' : ''}
            {t(`lesson.steps.${s.kind}`)}
          </li>
        ))}
      </ol>

      {/* Instruction */}
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface/80 px-4 py-3">
        <span className="text-2xl" aria-hidden="true">
          ☝️
        </span>
        <p className="flex-1 text-lg">{instruction}</p>
      </div>

      {/* Text */}
      <div className="relative flex min-h-28 flex-col items-center justify-center rounded-2xl border border-border bg-surface/60 px-4 py-4">
        {phase === 'intro' ? (
          <IntroPrompt
            stageKey={showingIntroKey}
            demoChar={demoChar}
            startChar={startChar}
            reduceMotion={settings.reduceMotion}
          />
        ) : (
          <>
            {step.kind === 'check' && <p className="mb-2 text-sm text-muted">{t('lesson.checkNote')}</p>}
            <TextLine
              text={session.text}
              index={session.index}
              shake={shake}
              showSpaceDots={chapter.id <= 2}
              reduceMotion={settings.reduceMotion}
            />
            {hint !== 'none' && session.expected && (
              <p className="mt-3 text-sm text-muted">→ {fingerName(session.expected, t)}</p>
            )}
          </>
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute top-2 right-3 rounded-full bg-success px-3 py-1 font-bold text-black"
            >
              ✨ {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {phase === 'between' && (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-surface/95 text-2xl font-bold text-success">
            ✓ {t('lesson.stepDone', { step: t(`lesson.steps.${steps[stepIndex + 1]?.kind ?? 'check'}`) })}
          </div>
        )}
        {paused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-surface/95">
            <p className="text-3xl font-bold">⏸ {t('lesson.paused')}</p>
            <p className="text-muted">{t('lesson.pressAnyKey')}</p>
          </div>
        )}
      </div>

      {demo && (
        <div className="rounded-2xl border border-accent bg-surface/90 p-3">
          <ShiftDemo char={demo} reduceMotion={settings.reduceMotion} compact />
        </div>
      )}
      {caps && (
        <p role="alert" className="rounded-xl border border-error bg-error/15 px-4 py-2 font-semibold">
          ⚠ {t('lesson.capsLock')}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-accent bg-accent/10 px-4 py-2" onClick={() => setNotice(null)}>
          ⇧ {notice}
        </p>
      )}

      <KeyboardView
        className="mx-auto w-full max-w-4xl"
        pressed={pressed}
        targets={view.targets}
        wrongCode={wrongCode}
        hint={hint}
        heldCodes={heldCodes}
        showBumps={chapter.id <= 1}
      />
    </div>
  );
}

function IntroPrompt({
  stageKey,
  demoChar,
  startChar,
  reduceMotion,
}: {
  stageKey?: string;
  demoChar?: string;
  startChar: string;
  reduceMotion: boolean;
}) {
  const { t } = useTranslation();
  return (
    <AnimatePresence mode="wait">
      {stageKey ? (
        <motion.div
          key={stageKey}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 160, scale: 0.3 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 160, scale: 0.3 }}
          transition={{ type: 'spring', stiffness: 180, damping: 16 }}
          className="flex flex-col items-center gap-3"
        >
          <span className="text-sm font-semibold tracking-widest text-accent uppercase">{t('lesson.newKey')}</span>
          <kbd className="glow flex h-28 w-28 items-center justify-center rounded-2xl border-2 border-accent border-b-8 bg-surface2 font-mono text-6xl font-bold">
            {keyName(stageKey, t)}
          </kbd>
          <span className="text-lg">{fingerName(stageKey, t)}</span>
        </motion.div>
      ) : demoChar ? (
        <motion.div key="demo" className="flex flex-col items-center gap-2">
          <ShiftDemo char={demoChar} reduceMotion={reduceMotion} />
          <p className="text-xl font-bold" data-testid="press-to-start" data-key=" ">
            {t('lesson.pressToStart', { key: keyName(' ', t) })}
          </p>
        </motion.div>
      ) : (
        <motion.p
          key="start"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-2xl font-bold"
          data-testid="press-to-start"
          data-key={startChar}
        >
          {t('lesson.pressToStart', { key: keyName(startChar, t) })}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-20 rounded-xl border border-border bg-surface px-3 py-1.5 text-center">
      <div className="font-mono text-xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
