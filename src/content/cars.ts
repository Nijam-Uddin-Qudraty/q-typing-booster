// The 25 cars (SPEC §9). Every name and design is invented for this project.
// Art is side-view SVG made in code: body (tinted by the paint), windows, lights, wheels and Mk add-ons.
import type { CarLook } from '../db/db';

export type CarClass = 'family' | 'street' | 'sports' | 'electric' | 'muscle' | 'rally' | 'retro' | 'supercar' | 'hypercar' | 'concept';

/**
 * Side-view shape (car faces right). Heights are above the bottom of the body; `cab` gives the
 * rear window base, roof start, roof end and windscreen base as parts of the length.
 */
export interface SideShape {
  len: number;
  tailH: number;
  beltH: number;
  roofH: number;
  cab: [number, number, number, number];
  noseH: number;
  wheels: [number, number];
  r: number; // wheel radius
  round: number; // corner rounding
  wing?: boolean; // a fixed rear wing from Mk I
}

export interface CarDef {
  id: string;
  name: string;
  cls: CarClass;
  level: number; // unlock level (free cars count as level 1)
  free?: boolean;
  side: SideShape;
}

const S = (
  len: number,
  tailH: number,
  beltH: number,
  roofH: number,
  cab: [number, number, number, number],
  noseH: number,
  wheels: [number, number],
  r: number,
  round: number,
  wing = false,
): SideShape => ({ len, tailH, beltH, roofH, cab, noseH, wheels, r, round, wing });

export const CARS: CarDef[] = [
  // Family: everyday model cars
  { id: 'kikoHatch', name: 'Kiko Hatch', cls: 'family', level: 1, free: true, side: S(80, 21, 15, 30, [0.05, 0.12, 0.56, 0.7], 12, [0.18, 0.8], 7.5, 6) },
  { id: 'sedrin', name: 'Sedrin', cls: 'family', level: 2, side: S(96, 14, 15, 27, [0.2, 0.31, 0.6, 0.72], 11, [0.17, 0.8], 7.5, 6) },
  { id: 'roomio', name: 'Roomio', cls: 'family', level: 8, side: S(96, 31, 16, 35, [0.03, 0.05, 0.74, 0.86], 15, [0.16, 0.82], 7.5, 7) },
  { id: 'bimo', name: 'Bimo', cls: 'street', level: 1, free: true, side: S(78, 20, 14, 29, [0.06, 0.14, 0.58, 0.72], 12, [0.18, 0.8], 7, 7) },
  { id: 'tikkuS', name: 'Tikku S', cls: 'street', level: 3, side: S(84, 18, 14, 27, [0.08, 0.16, 0.56, 0.7], 10, [0.17, 0.81], 7.5, 5) },
  // Sports: speedy cars
  { id: 'arrowlineGT', name: 'Arrowline GT', cls: 'sports', level: 1, free: true, side: S(98, 13, 13, 23, [0.26, 0.4, 0.58, 0.74], 8, [0.18, 0.8], 8, 5) },
  { id: 'cometDash', name: 'Comet Dash', cls: 'sports', level: 2, side: S(94, 14, 13, 24, [0.22, 0.36, 0.56, 0.72], 8, [0.18, 0.8], 8, 6) },
  { id: 'swiftailRS', name: 'Swiftail RS', cls: 'sports', level: 6, side: S(100, 13, 12, 22, [0.28, 0.42, 0.58, 0.75], 7, [0.18, 0.8], 8, 4, true) },
  { id: 'sparkleE', name: 'Sparkle E', cls: 'electric', level: 1, free: true, side: S(90, 15, 14, 27, [0.16, 0.3, 0.62, 0.78], 10, [0.17, 0.81], 7.5, 9) },
  { id: 'ampGlide', name: 'Amp Glide', cls: 'electric', level: 9, side: S(98, 13, 13, 25, [0.18, 0.34, 0.62, 0.8], 8, [0.17, 0.81], 8, 9) },
  { id: 'brontosV8', name: 'Brontos V8', cls: 'muscle', level: 4, side: S(102, 15, 16, 26, [0.24, 0.36, 0.56, 0.66], 15, [0.17, 0.8], 8.5, 4) },
  { id: 'grizzline', name: 'Grizzline', cls: 'muscle', level: 12, side: S(104, 16, 16, 25, [0.26, 0.38, 0.56, 0.66], 16, [0.17, 0.8], 9, 4, true) },
  { id: 'dustrunner', name: 'Dustrunner', cls: 'rally', level: 5, side: S(86, 19, 15, 29, [0.1, 0.18, 0.56, 0.7], 12, [0.18, 0.8], 8.5, 5) },
  { id: 'gravelhawk', name: 'Gravelhawk', cls: 'rally', level: 14, side: S(90, 18, 15, 28, [0.12, 0.2, 0.56, 0.7], 11, [0.18, 0.8], 9, 5, true) },
  { id: 'oldtown64', name: 'Oldtown 64', cls: 'retro', level: 7, side: S(96, 13, 14, 26, [0.25, 0.35, 0.58, 0.68], 13, [0.17, 0.8], 7.5, 10) },
  { id: 'chromella', name: 'Chromella', cls: 'retro', level: 16, side: S(100, 14, 15, 26, [0.26, 0.37, 0.57, 0.67], 13, [0.17, 0.8], 8, 12) },
  // Supercars
  { id: 'vortexaGT', name: 'Vortexa GT', cls: 'supercar', level: 10, side: S(104, 13, 12, 21, [0.3, 0.42, 0.58, 0.75], 7, [0.18, 0.8], 8.5, 4, true) },
  { id: 'stormara', name: 'Stormara', cls: 'supercar', level: 18, side: S(106, 12, 11, 20, [0.32, 0.44, 0.58, 0.76], 6, [0.18, 0.81], 8.5, 3, true) },
  { id: 'zephyrion', name: 'Zephyrion', cls: 'supercar', level: 20, side: S(106, 13, 11, 21, [0.3, 0.43, 0.59, 0.77], 6, [0.18, 0.8], 8.5, 4, true) },
  { id: 'vellora', name: 'Vellora GT', cls: 'supercar', level: 28, side: S(108, 12, 11, 20, [0.33, 0.45, 0.6, 0.78], 5, [0.18, 0.81], 9, 5, true) },
  // Hypercars and concepts: the fastest
  { id: 'nebulonX', name: 'Nebulon X', cls: 'hypercar', level: 25, side: S(108, 12, 11, 19, [0.34, 0.44, 0.56, 0.74], 5, [0.18, 0.8], 8.5, 4, true) },
  { id: 'qudraHyper', name: 'Qudra Hyper', cls: 'hypercar', level: 32, side: S(110, 12, 10, 19, [0.35, 0.45, 0.57, 0.75], 5, [0.18, 0.8], 9, 4, true) },
  { id: 'jetstreak', name: 'Jetstreak', cls: 'hypercar', level: 35, side: S(112, 11, 10, 18, [0.36, 0.46, 0.56, 0.74], 4, [0.17, 0.81], 9, 3, true) },
  { id: 'neonFlux', name: 'Neon Flux', cls: 'concept', level: 38, side: S(106, 12, 11, 20, [0.2, 0.36, 0.62, 0.82], 6, [0.17, 0.82], 8.5, 10) },
  { id: 'qZero', name: 'Q-Zero', cls: 'concept', level: 45, side: S(110, 11, 10, 19, [0.22, 0.38, 0.62, 0.84], 5, [0.17, 0.82], 9, 9, true) },
];

export const FREE_CARS = CARS.filter((c) => c.free).map((c) => c.id);

/** 12 paint colours, free from the start. */
export const PAINTS = [
  '#e53935',
  '#fb8c00',
  '#fdd835',
  '#43a047',
  '#00acc1',
  '#1e88e5',
  '#3949ab',
  '#8e24aa',
  '#d81b60',
  '#f5f5f5',
  '#757575',
  '#212121',
];

export const FINISHES: { id: CarLook['finish']; level: number }[] = [
  { id: 'gloss', level: 1 },
  { id: 'matte', level: 8 },
  { id: 'metallic', level: 15 },
  { id: 'chrome', level: 22 },
  { id: 'neon', level: 30 },
];

export const UNDERGLOW_LEVEL = 12;
export const UNDERGLOWS = ['#22d3ee', '#a855f7', '#22c55e', '#f97316', '#ec4899'];

export const findCar = (id: string): CarDef => CARS.find((c) => c.id === id) ?? CARS[0]!;

/** Mk II unlocks at the car's level + 3, Mk III at + 6 (SPEC §9). */
export function versionLevel(car: CarDef, mk: number): number {
  return car.level + (mk - 1) * 3;
}

export function carUnlocked(car: CarDef, level: number): boolean {
  return car.free || level >= car.level;
}

export const DEFAULT_LOOK: CarLook = { version: 1, paint: PAINTS[5]!, finish: 'gloss', decal: '', underglow: '' };

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  const r = ch(n >> 16);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

type Pt = [number, number];

/** A closed path through the points with rounded corners. */
function roundedPath(pts: Pt[], radius: number): string {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i - 1 + n) % n]!;
    const [x, y] = pts[i]!;
    const [nx, ny] = pts[(i + 1) % n]!;
    const l1 = Math.hypot(x - px, y - py) || 1;
    const l2 = Math.hypot(nx - x, ny - y) || 1;
    const r = Math.min(radius, l1 / 2, l2 / 2);
    const ax = x + ((px - x) / l1) * r;
    const ay = y + ((py - y) / l1) * r;
    const bx = x + ((nx - x) / l2) * r;
    const by = y + ((ny - y) / l2) * r;
    d += `${i ? 'L' : 'M'}${ax.toFixed(2)},${ay.toFixed(2)} Q${x.toFixed(2)},${y.toFixed(2)} ${bx.toFixed(2)},${by.toFixed(2)} `;
  }
  return `${d}Z`;
}

/** The side-view art is drawn in this box: 120 wide, 50 high, ground at y = 46. */
export const CAR_VIEW = { w: 120, h: 50, ground: 46 } as const;

/** Where the wheels are, in CAR_VIEW units (the race view draws spinning wheels there). */
export function carWheels(car: CarDef): { x: number; y: number; r: number }[] {
  const { len, wheels, r } = car.side;
  const x0 = (CAR_VIEW.w - len) / 2;
  return wheels.map((f) => ({ x: x0 + len * f, y: CAR_VIEW.ground - r, r }));
}

/** One wheel as SVG, centred on 0,0. Mk III gets bright rims. */
export function wheelSvg(r: number, mk: number): string {
  const rim = mk >= 3 ? '#fbbf24' : '#c9d1dc';
  const spokes = Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * Math.PI * 2;
    return `<line x1="0" y1="0" x2="${(Math.cos(a) * r * 0.55).toFixed(2)}" y2="${(Math.sin(a) * r * 0.55).toFixed(2)}" stroke="#475569" stroke-width="${(r * 0.16).toFixed(2)}" stroke-linecap="round"/>`;
  }).join('');
  return `<circle r="${r}" fill="#111317"/><circle r="${r * 0.86}" fill="none" stroke="#2a2f38" stroke-width="${r * 0.12}"/><circle r="${r * 0.62}" fill="${rim}"/>${spokes}<circle r="${r * 0.16}" fill="#1f2937"/>`;
}

/** Side-view car art as an SVG string (facing right). Used by the garage and the race. */
export function carSvg(car: CarDef, look: CarLook, opts: { ghost?: boolean; flames?: boolean; wheels?: boolean } = {}): string {
  const { len, tailH, beltH, roofH, cab, noseH, r, round, wing } = car.side;
  const x0 = (CAR_VIEW.w - len) / 2;
  const x1 = x0 + len;
  const yb = CAR_VIEW.ground - r * 0.55; // bottom of the body
  const X = (f: number) => x0 + len * f;
  const Y = (h: number) => yb - h;
  const paint = look.paint;
  const dark = shade(paint, -0.55);
  const id = `g${car.id}${look.finish}${paint.slice(1)}`;
  let fill = paint;
  let defs = `<filter id="blur${id}" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="2.2"/></filter>`;
  defs += `<linearGradient id="glass${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cdeeff"/><stop offset="1" stop-color="#4f8fc0"/></linearGradient>`;
  if (look.finish === 'metallic' || look.finish === 'gloss' || look.finish === 'neon') {
    const top = look.finish === 'metallic' ? 0.4 : 0.22;
    defs += `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(paint, top)}"/><stop offset="0.55" stop-color="${paint}"/><stop offset="1" stop-color="${shade(paint, -0.35)}"/></linearGradient>`;
    fill = `url(#${id})`;
  } else if (look.finish === 'chrome') {
    defs += `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${shade(paint, 0.5)}"/><stop offset="0.55" stop-color="${shade(paint, -0.45)}"/><stop offset="0.8" stop-color="${shade(paint, 0.55)}"/><stop offset="1" stop-color="${shade(paint, -0.2)}"/></linearGradient>`;
    fill = `url(#${id})`;
  } else if (look.finish === 'matte') {
    fill = shade(paint, -0.15);
  }
  const mk = look.version;
  const body: Pt[] = [
    [x0, yb],
    [x0, Y(tailH)],
    [X(cab[0]), Y(beltH)],
    [X(cab[1]), Y(roofH)],
    [X(cab[2]), Y(roofH)],
    [X(cab[3]), Y(beltH)],
    [x1 - 2, Y(noseH)],
    [x1, Y(noseH * 0.45)],
    [x1, yb],
  ];
  const bodyPath = roundedPath(body, round);
  const parts: string[] = [];
  // shadow and underglow
  parts.push(`<ellipse cx="${(x0 + x1) / 2}" cy="${CAR_VIEW.ground + 0.5}" rx="${len / 2 + 2}" ry="2.2" fill="#000" opacity="0.35"/>`);
  if (look.underglow) parts.push(`<ellipse cx="${(x0 + x1) / 2}" cy="${CAR_VIEW.ground}" rx="${len / 2 + 4}" ry="4" fill="${look.underglow}" opacity="0.7" filter="url(#blur${id})"/>`);
  if (mk >= 3 && opts.flames !== false) {
    parts.push(`<path d="M${x0},${yb - 3} L${x0 - 9},${yb - 1.5} L${x0},${yb} Z" fill="#ff9800"/><path d="M${x0},${yb - 2.2} L${x0 - 5},${yb - 1.5} L${x0},${yb - 0.8} Z" fill="#fff59d"/>`);
  }
  // wings sit behind the body
  if (wing || mk >= 2) {
    const wx = x0 + 2;
    const wy = Y(Math.max(tailH, beltH)) - (wing ? 5 : 3);
    parts.push(`<rect x="${wx + 3}" y="${wy + 1}" width="1.6" height="${(wing ? 5 : 3) + 1}" fill="${dark}"/><rect x="${wx}" y="${wy - 1}" width="${wing ? 13 : 10}" height="2.4" rx="1" fill="${shade(paint, -0.45)}"/>`);
  }
  parts.push(`<path d="${bodyPath}" fill="${fill}" stroke="${dark}" stroke-width="0.9"/>`);
  // windows: one glass shape split by a pillar
  const g0 = X(cab[0]) + 3;
  const g1 = X(cab[1]) + 1.2;
  const g2 = X(cab[2]) - 0.8;
  const g3 = X(cab[3]) - 3.2;
  const gy = Y(beltH) - 1.2;
  const gt = Y(roofH) + 1.6;
  if (g3 - g0 > 8 && gy - gt > 3) {
    parts.push(`<path d="${roundedPath([[g0, gy], [g1, gt], [g2, gt], [g3, gy]], 1.5)}" fill="url(#glass${id})" stroke="${shade(paint, -0.65)}" stroke-width="0.7"/>`);
    const px = car.cls === 'concept' ? -1 : g0 + (g3 - g0) * 0.48;
    if (px > 0) parts.push(`<line x1="${px}" y1="${gt}" x2="${px + 1}" y2="${gy}" stroke="${shade(paint, -0.4)}" stroke-width="1.6"/>`);
    parts.push(`<path d="M${g1 + 2},${gt + 1.5} L${g1 + 6},${gt + 1.5} L${g0 + 6},${gy - 1}" stroke="#fff" stroke-width="0.8" fill="none" opacity="0.55"/>`);
  }
  // shine along the side, door line, handle
  if (look.finish !== 'matte') parts.push(`<path d="M${x0 + 4},${Y(beltH * 0.62)} L${x1 - 6},${Y(Math.min(beltH, noseH) * 0.62)}" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="0.28"/>`);
  const doorX = X((cab[0] + cab[3]) / 2);
  parts.push(`<line x1="${doorX}" y1="${Y(beltH) + 1}" x2="${doorX}" y2="${yb - 2}" stroke="${dark}" stroke-width="0.5" opacity="0.6"/>`);
  parts.push(`<rect x="${doorX - 5}" y="${Y(beltH * 0.72)}" width="3" height="0.9" rx="0.4" fill="${dark}" opacity="0.7"/>`);
  // stripes and class details
  if (car.cls === 'muscle' || car.cls === 'retro') {
    parts.push(`<path d="M${x0 + 2},${Y(beltH * 0.38)} L${x1 - 2},${Y(beltH * 0.38)}" stroke="#fff" stroke-width="1.6" opacity="0.8"/>`);
  }
  if (car.cls === 'rally') {
    parts.push(`<rect x="${X(cab[1]) + 2}" y="${Y(roofH) - 2.2}" width="${(cab[2] - cab[1]) * len - 4}" height="1.4" rx="0.6" fill="#333"/>`);
    parts.push(`<circle cx="${doorX + 6}" cy="${Y(beltH * 0.5)}" r="3.6" fill="#fff"/><text x="${doorX + 6}" y="${Y(beltH * 0.5) + 1.6}" font-size="4.4" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#111">7</text>`);
  }
  if (car.cls === 'supercar' || car.cls === 'hypercar') {
    parts.push(`<path d="M${X(cab[3]) - 6},${Y(beltH * 0.55)} L${X(cab[3]) - 16},${Y(beltH * 0.45)} L${X(cab[3]) - 14},${Y(beltH * 0.2)} Z" fill="#0b0f1a" opacity="0.55"/>`);
  }
  if (mk >= 2) parts.push(`<rect x="${X(0.22)}" y="${yb - 1.6}" width="${len * 0.56}" height="2" rx="0.8" fill="${shade(paint, -0.5)}"/>`);
  if (mk >= 3) parts.push(`<path d="M${x0 + 3},${Y(beltH * 0.85)} L${x1 - 8},${Y(Math.min(beltH, noseH) * 0.85)}" stroke="#22d3ee" stroke-width="0.9"/>`);
  if (look.decal) parts.push(`<circle cx="${doorX - 8}" cy="${Y(beltH * 0.45)}" r="3.4" fill="#fff" opacity="0.92"/><text x="${doorX - 8}" y="${Y(beltH * 0.45) + 1.5}" font-size="4.4" text-anchor="middle" font-family="sans-serif" fill="#111">★</text>`);
  // lights
  parts.push(`<path d="M${x1 - 5},${Y(noseH) + 1.2} L${x1 - 0.6},${Y(noseH * 0.8)} L${x1 - 0.6},${Y(noseH * 0.55)} L${x1 - 5},${Y(noseH * 0.62)} Z" fill="#fffbe6"/>`);
  parts.push(`<rect x="${x0 - 0.2}" y="${Y(tailH) + 1.5}" width="2.4" height="${Math.max(2.2, tailH * 0.22)}" rx="0.8" fill="#ff1744"/>`);
  // wheels with dark arches behind them
  const wheelsAt = carWheels(car);
  for (const w of wheelsAt) parts.push(`<circle cx="${w.x}" cy="${w.y}" r="${w.r + 1.4}" fill="#0b0d12"/>`);
  if (opts.wheels !== false) for (const w of wheelsAt) parts.push(`<g transform="translate(${w.x} ${w.y})">${wheelSvg(w.r, mk)}</g>`);
  const neon = look.finish === 'neon' ? `<path d="${bodyPath}" fill="none" stroke="${shade(paint, 0.55)}" stroke-width="2.2" filter="url(#blur${id})"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CAR_VIEW.w} ${CAR_VIEW.h}" width="${CAR_VIEW.w * 2}" height="${CAR_VIEW.h * 2}"${opts.ghost ? ' opacity="0.45"' : ''}><defs>${defs}</defs>${neon}${parts.join('')}</svg>`;
}

export function carDataUrl(car: CarDef, look: CarLook, opts?: { ghost?: boolean; wheels?: boolean }): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(carSvg(car, look, opts))}`;
}

/** One wheel as a data URL (for the race view, which spins it). */
export function wheelDataUrl(r: number, mk: number, ghost = false): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r} ${-r} ${r * 2} ${r * 2}" width="${r * 8}" height="${r * 8}"${ghost ? ' opacity="0.45"' : ''}>${wheelSvg(r, mk)}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Everything the race view needs to draw a car: the body without wheels, a wheel, and where the wheels go. */
export interface CarArt {
  /** The whole car, for lists. */
  thumb: string;
  img: string;
  wheelImg: string;
  wheels: { x: number; y: number; r: number }[];
  /** x of the front and back of the body, in CAR_VIEW units. */
  nose: number;
  tail: number;
}

export function carArt(car: CarDef, look: CarLook, opts: { ghost?: boolean } = {}): CarArt {
  return {
    thumb: carDataUrl(car, look, { ghost: opts.ghost }),
    img: carDataUrl(car, look, { ghost: opts.ghost, wheels: false }),
    wheelImg: wheelDataUrl(car.side.r, look.version, opts.ghost),
    wheels: carWheels(car),
    nose: (CAR_VIEW.w + car.side.len) / 2,
    tail: (CAR_VIEW.w - car.side.len) / 2,
  };
}
