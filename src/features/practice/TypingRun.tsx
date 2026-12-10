import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { KeyboardGate } from '../keyboard/KeyboardGate';
import { useTranslation } from 'react-i18next';
import { audio } from '../../engine/audio/AudioEngine';
import { charInfo, requiredShift } from '../../engine/typing/fingerMap';
import { TypingSession } from '../../engine/typing/TypingSession';
import { useKeys } from '../../engine/typing/useKeys';
import { useSettings } from '../../stores/app';
import { KeyboardView, type HintLevel } from '../learn/KeyboardView';
import { formatTime } from '../learn/lessonText';
import { TextLine } from '../learn/TextLine';

export interface RunResult {
  sessions: TypingSession[];
  wpm: number;
  acc: number;
  durationMs: number;
  wrongShiftPct: number;
  correct: number;
}

/** Sums several sessions (timed runs continue with new text when the old one ends). */
export function summarize(sessions: TypingSession[], durationMs?: number): RunResult {
  const correct = sessions.reduce((s, x) => s + x.index, 0);
  const keys = sessions.reduce((s, x) => s + x.keystrokes, 0);
  const good = sessions.reduce((s, x) => s + x.correct, 0);
  const shifted = sessions.reduce((s, x) => s + x.shiftedTotal, 0);
  const wrongShift = sessions.reduce((s, x) => s + x.wrongShift, 0);
  const ms = durationMs ?? sessions.reduce((s, x) => s + x.elapsedMs, 0);
  return {
    sessions,
    correct,
    durationMs: ms,
    wpm: ms > 0 ? Math.round(correct / 5 / (ms / 60000)) : 0,
    acc: keys ? Math.round((good / keys) * 100) : 100,
    wrongShiftPct: shifted ? Math.round((wrongShift / shifted) * 100) : 0,
  };
}

/**
 * A typing area for practice, tests and races: text line, live numbers and the on-screen keyboard.
 * Stop on error, like lessons. With `timeLimitMs` it keeps adding text until the time is up.
 */
export function TypingRun({
  makeText,
  timeLimitMs,
  strictShift = false,
  showKeyboard = true,
  onDone,
  onExit,
}: {
  makeText: () => string;
  timeLimitMs?: number;
  strictShift?: boolean;
  showKeyboard?: boolean;
  onDone: (r: RunResult) => void;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const sessions = useRef<TypingSession[]>([]);
  const [session, setSession] = useState(() => {
    const s = new TypingSession(makeText(), { strictShift });
    sessions.current = [s];
    return s;
  });
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [wrongCode, setWrongCode] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [caps, setCaps] = useState(false);
  const [paused, setPaused] = useState(false);
  const startAt = useRef<number | null>(null);
  const pausedMs = useRef(0);
  const pauseStart = useRef<number | null>(null);
  const finished = useRef(false);
  const [now, setNow] = useState(() => performance.now());

  const elapsed = () =>
    startAt.current === null ? 0 : performance.now() - startAt.current - pausedMs.current - (pauseStart.current ? performance.now() - pauseStart.current : 0);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    audio.effect('complete');
    onDone(summarize(sessions.current, timeLimitMs ? Math.min(timeLimitMs, elapsed()) : undefined));
  };

  useEffect(() => {
    if (!timeLimitMs) return;
    const id = window.setInterval(() => {
      setNow(performance.now());
      if (startAt.current !== null && !pauseStart.current && elapsed() >= timeLimitMs) finish();
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimitMs]);

  const pause = () => {
    if (paused || startAt.current === null) return;
    pauseStart.current = performance.now();
    session.pause(performance.now());
    setPaused(true);
  };
  const resume = () => {
    if (pauseStart.current !== null) pausedMs.current += performance.now() - pauseStart.current;
    pauseStart.current = null;
    session.resume(performance.now());
    setPaused(false);
  };

  const { pressed, shift } = useKeys({
    onBlur: pause,
    onDown: (e) => {
      if (finished.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const printable = e.key.length === 1;
      if (printable || e.key === 'Backspace' || e.key === 'Tab') e.preventDefault();
      if (e.key === 'Escape') {
        if (paused) resume();
        else if (startAt.current === null) onExit();
        else pause();
        return;
      }
      if (paused) {
        if (!e.repeat) resume();
        return;
      }
      if (e.repeat || e.isComposing || !printable) return;
      if (e.getModifierState('CapsLock')) {
        setCaps(true);
        return;
      }
      if (caps) setCaps(false);
      startAt.current ??= performance.now();
      const res = session.input(e.key, shift(), performance.now());
      if (res.kind === 'correct') {
        audio.key(e.key === ' ' ? 'space' : 'letter');
        if (res.done) {
          if (timeLimitMs) {
            const next = new TypingSession(makeText(), { strictShift });
            sessions.current.push(next);
            setSession(next);
          } else finish();
        }
      } else if (res.kind === 'wrong') {
        audio.effect('error');
        setWrongCode(e.code);
        window.setTimeout(() => setWrongCode((c) => (c === e.code ? null : c)), 350);
        setShake((s) => s + 1);
      }
      rerender();
    },
  });

  const view = useMemo(() => {
    const ch = session.expected ?? ' ';
    const info = charInfo(ch);
    const need = requiredShift(ch);
    const targets = info ? [info.key.code] : [];
    if (need) targets.push(need === 'left' ? 'ShiftLeft' : 'ShiftRight');
    return targets;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, session.index]);

  const hint: HintLevel = settings.hints === 'never' ? 'none' : settings.hints === 'always' || session.wrongInRow >= 2 ? 'full' : 'glow';
  const live = summarize(sessions.current, startAt.current === null ? 0 : elapsed());
  void now;

  return (
    <div className="flex flex-col gap-3" onPaste={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>
      <KeyboardGate />
      <div className="flex flex-wrap items-center justify-center gap-6 text-lg" data-testid="run-stats">
        {timeLimitMs && (
          <span>
            {t('practice.timeLeft')}:{' '}
            <b className="font-mono">{formatTime(Math.max(0, timeLimitMs - (startAt.current === null ? 0 : elapsed())))}</b>
          </span>
        )}
        <span>
          {t('lesson.wpm')}: <b className="font-mono">{live.wpm}</b>
        </span>
        <span>
          {t('lesson.acc')}: <b className="font-mono">{live.acc}%</b>
        </span>
      </div>
      <div className="relative flex min-h-28 flex-col items-center justify-center rounded-2xl border border-border bg-surface/60 px-4 py-4">
        <TextLine text={session.text} index={session.index} shake={shake} showSpaceDots={false} reduceMotion={settings.reduceMotion} />
        {paused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-surface/95">
            <p className="text-2xl font-bold">⏸ {t('lesson.paused')}</p>
            <p className="text-muted">{t('lesson.pressAnyKey')}</p>
          </div>
        )}
      </div>
      {caps && <p role="alert" className="rounded-xl border border-error bg-error/15 p-2 text-center font-semibold">⚠ {t('lesson.capsLock')}</p>}
      {showKeyboard && <KeyboardView pressed={pressed} targets={view} wrongCode={wrongCode} hint={hint} />}
    </div>
  );
}
