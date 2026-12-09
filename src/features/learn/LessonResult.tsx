import { useEffect } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { SCORING } from '../../config/game';
import type { LessonDef } from '../../content/curriculum';
import { audio } from '../../engine/audio/AudioEngine';
import { Button, Card, KeyCap } from '../../ui/kit';
import { formatTime, keyName } from './lessonText';

export interface ResultData {
  stars: number;
  acc: number;
  wpm: number;
  timeMs: number;
  hardest?: string;
  xp: number;
  passed: boolean;
  failsInRow: number;
  chapterDone: number | null;
}

export function LessonResult({
  result,
  lesson,
  onNext,
  onRepeat,
  onMap,
  onContinueAnyway,
  onPracticeWeak,
}: {
  result: ResultData;
  lesson: LessonDef;
  onNext?: () => void;
  onRepeat: () => void;
  onMap: () => void;
  onContinueAnyway?: () => void;
  onPracticeWeak?: () => void;
}) {
  const { t } = useTranslation();
  const r = result;

  useEffect(() => {
    const ids = Array.from({ length: r.stars }, (_, i) =>
      window.setTimeout(() => audio.effect('star'), 700 + i * 350),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') onRepeat();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('keydown', onKey);
    };
  }, [r.stars, onRepeat]);

  const message = !r.passed ? t('result.keepGoing') : r.stars === 3 ? t('result.great') : t('result.better');
  const showContinue = !r.passed && r.failsInRow >= SCORING.failsBeforeContinueAnyway && onContinueAnyway;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-8" data-testid="lesson-result">
      <Card className="text-center">
        <p className="text-sm text-muted">{lesson.id}</p>
        <h1 className="mb-2 text-3xl font-bold">{r.passed ? t('result.passed') : t('result.failed')}</h1>
        <div className="my-4 flex justify-center gap-3" aria-label={`${r.stars} / 3`}>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.6 + i * 0.35, type: 'spring', stiffness: 260, damping: 12 }}
              className={`text-6xl ${i < r.stars ? '' : 'opacity-20 grayscale'}`}
            >
              ⭐
            </motion.span>
          ))}
        </div>
        <p className="mb-6 text-xl">{message}</p>

        <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact label={t('result.wpm')} value={`${r.wpm} WPM`} />
          <Fact label={t('result.accuracy')} value={`${r.acc}%`} />
          <Fact label={t('result.time')} value={formatTime(r.timeMs)} />
          <Fact label={t('result.hardestKey')} value={r.hardest ? <KeyCap small>{keyName(r.hardest, t)}</KeyCap> : '—'} />
        </dl>

        {r.xp > 0 && <p className="mb-4 text-lg font-bold text-success">{t('result.xp', { xp: r.xp })}</p>}
        {!r.passed && (
          <p className="mb-4 text-muted">{t('result.failNote', { need: SCORING.passAccuracy, acc: r.acc })}</p>
        )}
        {showContinue && <p className="mb-4">{t('result.threeFails')}</p>}

        {r.chapterDone !== null && (
          <div className="mb-6 rounded-xl border border-accent bg-accent/10 p-4 text-left">
            <p className="mb-1 font-bold">🎉 {t('result.chapterDone', { n: r.chapterDone })}</p>
            <p>
              💡 {t('chapters.tip')}: {t(`tips.${r.chapterDone}`)}
            </p>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={onMap}>{t('result.map')}</Button>
          <Button onClick={onRepeat} variant={r.passed ? 'secondary' : 'primary'} autoFocus={!r.passed}>
            ↻ {t('result.repeat')}
          </Button>
          {r.passed && onNext && (
            <Button variant="primary" onClick={onNext} autoFocus data-testid="next-lesson">
              {t('result.next')} →
            </Button>
          )}
          {showContinue && onPracticeWeak && <Button onClick={onPracticeWeak}>{t('result.practiceWeak')}</Button>}
          {showContinue && (
            <Button onClick={onContinueAnyway} title={t('result.continueAnywayHelp')}>
              {t('result.continueAnyway')} →
            </Button>
          )}
        </div>
        {showContinue && <p className="mt-3 text-sm text-muted">{t('result.continueAnywayHelp')}</p>}
      </Card>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface2 p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-xl font-bold">{value}</dd>
    </div>
  );
}
