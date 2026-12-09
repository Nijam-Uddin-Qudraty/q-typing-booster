// Tunable numbers. See docs/SPEC.md. Change them here, not in the code.

export const SCORING = {
  passAccuracy: 80, // ⭐ — the owner's "bare minimum"
  twoStarAccuracy: 90,
  threeStarAccuracy: 95, // plus the chapter speed goal
  failsBeforeContinueAnyway: 3,
  minCharsForWpm: 10,
};

export const STEP_LENGTHS = {
  warmup: 30,
  drill: 40,
  mix: 50,
  words: 50,
  wordsLesson: 90, // "Words" lessons have a longer words step
  checkMin: 40,
  checkMax: 150,
};

export const XP = {
  firstPass: 10,
  perStar: 10,
  streakBonusPerDay: 5,
  streakBonusMax: 35,
  maxLevel: 50,
  dailyReview: 15,
  practicePerMinute: 5,
  practiceMaxPerDay: 30,
  raceFinished: 15,
  racePlace: [15, 10, 5] as readonly number[],
  personalBest: 10,
  championshipWin: 30,
};

/** Placement test (SPEC §5.10): skip chapters 0–4 or 0–8. */
export const PLACEMENT = {
  durationMs: 60_000,
  level1: { wpm: 15, acc: 90, lastChapter: 4 },
  level2: { wpm: 30, acc: 92, lastChapter: 8 },
};

export const PRACTICE_MINUTES = [1, 2, 5] as const;
export const WPM_CLUBS = [20, 40, 60, 80, 100] as const;

export const COMBO_MILESTONES = [10, 25, 50] as const;

export const HINTS = {
  minAttemptsForFade: 10,
  glowOnlyAccuracy: 90,
  noHintAccuracy: 95,
  noHintMinAttempts: 60,
  wrongPressesForHint: 2,
};

export const RECENTLY_DELETED_DAYS = 30;
export const MAX_PROFILES = 20;
