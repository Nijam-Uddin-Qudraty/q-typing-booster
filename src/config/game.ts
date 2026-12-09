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
};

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
