// The dev version (built with VITE_DEV_UNLOCK=1): every lesson, car and reward is open, for testing.
import { XP } from './game';

export const DEV_UNLOCK = import.meta.env.VITE_DEV_UNLOCK === '1';

/** The level the screens should use: the real one, or the top level in the dev version. */
export const devLevel = (level: number): number => (DEV_UNLOCK ? XP.maxLevel : level);
