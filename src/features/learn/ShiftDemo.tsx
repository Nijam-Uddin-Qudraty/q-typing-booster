import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { requiredShift } from '../../engine/typing/fingerMap';
import { keyName } from './lessonText';

/**
 * The Shift "hold" animation (SPEC §5.5): ① hold Shift → ② tap the letter → ③ let go of the letter, then Shift.
 * Each stage lasts 600 ms; with reduce motion it shows all steps at once.
 */
export function ShiftDemo({ char, reduceMotion, compact = false }: { char: string; reduceMotion: boolean; compact?: boolean }) {
  const { t } = useTranslation();
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => setStage((s) => (s + 1) % 6), 600);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  const side = requiredShift(char) ?? 'right';
  const shiftDown = reduceMotion || (stage >= 1 && stage <= 3);
  const letterDown = !reduceMotion && stage === 2;
  const showCapital = reduceMotion || (stage >= 2 && stage <= 4);
  const lower = char.toLowerCase();
  const shiftKey = (
    <div className="relative">
      {shiftDown && (
        <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-full bg-accent px-2 text-xs font-extrabold text-on-accent">
          {t('lesson.hold')}
        </span>
      )}
      <motion.kbd
        animate={{ y: shiftDown ? 4 : 0 }}
        className={`flex h-14 items-center justify-center rounded-xl border-2 border-b-[6px] px-5 font-bold ${
          shiftDown ? 'border-accent bg-accent/25' : 'border-border bg-surface2'
        }`}
        style={shiftDown && !reduceMotion ? { outline: '3px dashed var(--accent)', outlineOffset: 4 } : undefined}
      >
        ⇧ {side === 'left' ? t('keys.leftShift') : t('keys.rightShift')}
      </motion.kbd>
    </div>
  );
  const letterKey = (
    <motion.kbd
      animate={{ y: letterDown ? 4 : 0 }}
      className={`flex h-14 w-14 items-center justify-center rounded-xl border-2 border-b-[6px] font-mono text-2xl font-bold ${
        letterDown ? 'border-accent bg-accent/25' : 'border-border bg-surface2'
      }`}
    >
      {keyName(lower, t)}
    </motion.kbd>
  );
  const steps = [t('lesson.shiftStep1'), t('lesson.shiftStep2'), t('lesson.shiftStep3')];
  const activeStep = reduceMotion ? -1 : stage <= 1 ? 0 : stage === 2 ? 1 : stage <= 4 ? 2 : -1;

  return (
    <div className={`flex flex-col items-center gap-4 ${compact ? '' : 'py-2'}`} data-testid="shift-demo">
      <div className="flex items-center gap-4 pt-6">
        {side === 'left' ? shiftKey : letterKey}
        <span className="text-2xl text-muted">+</span>
        {side === 'left' ? letterKey : shiftKey}
        <span className="text-2xl text-muted">=</span>
        <motion.span
          key={showCapital ? 'cap' : 'none'}
          initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-14 text-center font-mono text-5xl font-bold text-accent"
        >
          {showCapital ? char : '?'}
        </motion.span>
      </div>
      <ol className="flex flex-wrap justify-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li
            key={s}
            className={`rounded-full border px-3 py-1 ${i === activeStep ? 'border-accent bg-accent/20 font-semibold' : 'border-border'}`}
          >
            {['①', '②', '③'][i]} {s}
          </li>
        ))}
      </ol>
      {!reduceMotion && stage === 3 && <p className="text-sm font-semibold text-accent">{t('lesson.release')}</p>}
    </div>
  );
}
