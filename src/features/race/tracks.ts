// Track geometry (ARCHITECTURE §7): a closed centre line plus 8 lane offsets.
// A car's position = the point on its lane at progress × lane length, with the tangent for rotation.
import type { TrackId } from '../../engine/race/protocol';

export const WORLD_W = 1000;
export const WORLD_H = 600;
export const LANES = 8;
export const LANE_W = 19;

export interface TrackTheme {
  bg: string;
  bg2: string;
  asphalt: string;
  edge: string;
  line: string;
  deco: 'city' | 'desert' | 'snow';
}

export const THEMES: Record<TrackId, TrackTheme> = {
  neon: { bg: '#0b1026', bg2: '#141a3a', asphalt: '#23263a', edge: '#ff2bd6', line: '#5eead4', deco: 'city' },
  desert: { bg: '#d9a35f', bg2: '#c98b47', asphalt: '#5b4a3c', edge: '#f4e1c1', line: '#f8f1e3', deco: 'desert' },
  snow: { bg: '#e8f1f8', bg2: '#d3e3ef', asphalt: '#4a5563', edge: '#ffffff', line: '#e2e8f0', deco: 'snow' },
};

type Pt = { x: number; y: number };

/** Centre line, starting at the bottom middle and going right (anticlockwise on screen). */
function centreLine(id: TrackId, n = 900): Pt[] {
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const pts: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const a = Math.PI / 2 - (k / n) * Math.PI * 2; // start at bottom (y+)
    let x: number;
    let y: number;
    if (id === 'neon') {
      // stadium: superellipse with a high exponent gives long straights and round ends
      const p = 2 / 6;
      const c = Math.cos(a);
      const s = Math.sin(a);
      x = cx + 360 * Math.sign(c) * Math.abs(c) ** p;
      y = cy + 200 * Math.sign(s) * Math.abs(s) ** (2 / 3.2);
    } else if (id === 'desert') {
      // canyon: wider at one end, a gentle bend on the long sides
      const c = Math.cos(a);
      const s = Math.sin(a);
      x = cx + 370 * Math.sign(c) * Math.abs(c) ** (2 / 3);
      y = cy + 195 * s * (1 + 0.18 * c) + 22 * Math.sin(2 * a);
    } else {
      // snow peak: a soft bean shape
      const r = 1 - 0.12 * Math.cos(2 * a) - 0.06 * Math.sin(a);
      x = cx + 380 * Math.cos(a) * r;
      y = cy + 215 * Math.sin(a) * (1 + 0.05 * Math.cos(3 * a));
    }
    pts.push({ x, y });
  }
  return pts;
}

export interface Lane {
  pts: Pt[];
  cum: number[]; // cumulative length at each point
  length: number;
}

export interface TrackGeometry {
  id: TrackId;
  centre: Lane;
  lanes: Lane[];
}

function buildLane(centre: Pt[], offset: number): Lane {
  const n = centre.length;
  const pts = centre.map((p, k) => {
    const a = centre[(k - 1 + n) % n]!;
    const b = centre[(k + 1) % n]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Going anticlockwise on screen, the outward normal is (dy, -dx) rotated: use (-dy, dx) for outside.
    return { x: p.x - (dy / len) * offset, y: p.y + (dx / len) * offset };
  });
  const cum = [0];
  for (let k = 1; k <= n; k++) {
    const a = pts[k - 1]!;
    const b = pts[k % n]!;
    cum.push(cum[k - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { pts, cum, length: cum[n]! };
}

const cache = new Map<TrackId, TrackGeometry>();

export function trackGeometry(id: TrackId): TrackGeometry {
  let g = cache.get(id);
  if (!g) {
    const centre = centreLine(id);
    // Lane 0 is the inside lane. Inside is towards the centre of the track.
    const sign = insideSign(centre);
    const lanes = Array.from({ length: LANES }, (_, k) => buildLane(centre, sign * (k - (LANES - 1) / 2) * LANE_W));
    g = { id, centre: buildLane(centre, 0), lanes };
    cache.set(id, g);
  }
  return g;
}

function insideSign(centre: Pt[]): number {
  // Offsetting the bottom point by +1 must move it down (outwards) for the sign to be +1.
  const test = buildLane(centre, 10).pts[0]!;
  return test.y > centre[0]!.y ? 1 : -1;
}

/**
 * Position and heading on a lane for progress 0..1 (1 = one full lap = the whole text).
 * Progress follows the centre line, so cars with equal progress are side by side in every lane.
 */
export function pointOnLane(g: TrackGeometry, laneIndex: number, progress: number): { x: number; y: number; angle: number; curve: number } {
  const centre = g.centre;
  const lane = g.lanes[laneIndex] ?? centre;
  const d = (((progress % 1) + 1) % 1) * centre.length;
  let lo = 0;
  let hi = centre.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (centre.cum[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const n = lane.pts.length;
  const a = lane.pts[lo % n]!;
  const b = lane.pts[(lo + 1) % n]!;
  const c = lane.pts[(lo + 4) % n]!;
  const seg = centre.cum[lo + 1]! - centre.cum[lo]! || 1;
  const t = (d - centre.cum[lo]!) / seg;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const angle2 = Math.atan2(c.y - b.y, c.x - b.x);
  let curve = angle2 - angle;
  if (curve > Math.PI) curve -= Math.PI * 2;
  if (curve < -Math.PI) curve += Math.PI * 2;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle, curve };
}

/** Lane order for players: the middle lanes first, so a small race sits in the middle of the track. */
export function laneFor(index: number): number {
  const order = [3, 4, 2, 5, 1, 6, 0, 7];
  return order[index % LANES]!;
}
