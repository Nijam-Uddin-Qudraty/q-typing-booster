import { SCORING } from '../../config/game';

/** WPM = (correct characters ÷ 5) ÷ minutes. Null until enough characters are typed. */
export function wpm(correctChars: number, elapsedMs: number): number | null {
  if (correctChars < SCORING.minCharsForWpm || elapsedMs <= 0) return null;
  return Math.round(correctChars / 5 / (elapsedMs / 60000));
}

/** Accuracy % = correct keystrokes ÷ all keystrokes × 100, rounded. */
export function accuracy(correct: number, keystrokes: number): number | null {
  if (keystrokes === 0) return null;
  return Math.round((correct / keystrokes) * 100);
}

export type Stars = 0 | 1 | 2 | 3;

/** Stars for a lesson check. 0 means "try again". See SPEC §5.6. */
export function starsFor(acc: number, speed: number, goalWpm: number): Stars {
  if (acc < SCORING.passAccuracy) return 0;
  if (acc >= SCORING.threeStarAccuracy && speed >= goalWpm) return 3;
  if (acc >= SCORING.twoStarAccuracy) return 2;
  return 1;
}
