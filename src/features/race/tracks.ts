// Side-view race tracks: up to 8 lanes stacked from the back (top) to the front (bottom).
// Cars drive left to right from the start line to the finish line.
import type { TrackId } from '../../engine/race/protocol';

export const WORLD_W = 1000;
export const WORLD_H = 600;
export const LANES = 8;
/** The road takes the screen below the scenery. */
export const ROAD_TOP = 200;
export const ROAD_BOTTOM = 588;
export const START_X = 190;
export const FINISH_X = 950;

export interface TrackTheme {
  sky: string;
  sky2: string;
  far: string; // distant hills, dunes or skyline
  near: string;
  asphalt: string;
  asphalt2: string;
  edge: string; // kerbs
  line: string; // lane lines
  deco: 'city' | 'desert' | 'snow';
}

export const THEMES: Record<TrackId, TrackTheme> = {
  neon: {
    sky: '#0a0a24',
    sky2: '#2b1550',
    far: '#1b1640',
    near: '#120f2e',
    asphalt: '#22253a',
    asphalt2: '#1a1c2d',
    edge: '#ff2bd6',
    line: '#5eead4',
    deco: 'city',
  },
  desert: {
    sky: '#f6b36b',
    sky2: '#ffe2a8',
    far: '#d58d4a',
    near: '#b8723a',
    asphalt: '#5b4a3c',
    asphalt2: '#4d3e32',
    edge: '#f4e1c1',
    line: '#f8f1e3',
    deco: 'desert',
  },
  snow: {
    sky: '#8fb8e0',
    sky2: '#e6f2fb',
    far: '#c9dbea',
    near: '#f7fbff',
    asphalt: '#4a5563',
    asphalt2: '#3d4653',
    edge: '#ffffff',
    line: '#e2e8f0',
    deco: 'snow',
  },
};

/** Lane order as players join: middle lanes first. */
export function laneFor(index: number): number {
  const order = [3, 4, 2, 5, 1, 6, 0, 7];
  return order[index % LANES]!;
}

/** The screen rows for the lanes in use: back to front, evenly spread over the road. */
export function laneRows(lanes: number[]): Map<number, { top: number; h: number }> {
  const used = [...new Set(lanes)].sort((a, b) => a - b);
  const n = Math.max(3, used.length);
  const h = (ROAD_BOTTOM - ROAD_TOP) / n;
  const pad = (n - used.length) / 2; // centre a small field on the road
  return new Map(used.map((lane, k) => [lane, { top: ROAD_TOP + (k + pad) * h, h }]));
}

/** x of a car's nose for a progress from 0 (start line) to 1 (finish line). */
export const noseX = (progress: number): number => START_X + Math.max(0, Math.min(1, progress)) * (FINISH_X - START_X);
