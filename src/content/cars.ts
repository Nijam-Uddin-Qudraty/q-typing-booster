// The 18 cars of v1 (SPEC §9). Every name and design is invented for this project.
// Art is layered SVG made in code: body (tinted by the paint), windows, lights and Mk add-ons.
import type { CarLook } from '../db/db';

export type CarClass = 'street' | 'sports' | 'electric' | 'muscle' | 'rally' | 'retro' | 'supercar' | 'hypercar' | 'concept';

export interface CarDef {
  id: string;
  name: string;
  cls: CarClass;
  level: number; // unlock level (free cars count as level 1)
  free?: boolean;
  /** Shape numbers for the top-down art (car faces right, viewBox 0 0 100 50). */
  shape: { len: number; wid: number; nose: number; tail: number; cabinX: number; cabinLen: number; cabinWid: number; r: number };
}

const S = (len: number, wid: number, nose: number, tail: number, cabinX: number, cabinLen: number, cabinWid: number, r: number) => ({
  len,
  wid,
  nose,
  tail,
  cabinX,
  cabinLen,
  cabinWid,
  r,
});

export const CARS: CarDef[] = [
  { id: 'bimo', name: 'Bimo', cls: 'street', level: 1, free: true, shape: S(70, 36, 0.08, 0.05, 0.42, 0.34, 0.78, 9) },
  { id: 'tikkuS', name: 'Tikku S', cls: 'street', level: 3, shape: S(74, 36, 0.12, 0.06, 0.4, 0.32, 0.76, 8) },
  { id: 'arrowlineGT', name: 'Arrowline GT', cls: 'sports', level: 1, free: true, shape: S(84, 34, 0.3, 0.1, 0.46, 0.26, 0.7, 7) },
  { id: 'swiftailRS', name: 'Swiftail RS', cls: 'sports', level: 6, shape: S(86, 35, 0.34, 0.12, 0.46, 0.25, 0.68, 6) },
  { id: 'sparkleE', name: 'Sparkle E', cls: 'electric', level: 1, free: true, shape: S(76, 36, 0.2, 0.2, 0.4, 0.4, 0.8, 14) },
  { id: 'ampGlide', name: 'Amp Glide', cls: 'electric', level: 9, shape: S(82, 35, 0.26, 0.22, 0.38, 0.42, 0.78, 15) },
  { id: 'brontosV8', name: 'Brontos V8', cls: 'muscle', level: 4, shape: S(90, 40, 0.06, 0.04, 0.52, 0.26, 0.8, 6) },
  { id: 'grizzline', name: 'Grizzline', cls: 'muscle', level: 12, shape: S(92, 41, 0.1, 0.05, 0.5, 0.25, 0.78, 6) },
  { id: 'dustrunner', name: 'Dustrunner', cls: 'rally', level: 5, shape: S(78, 38, 0.06, 0.06, 0.42, 0.38, 0.82, 7) },
  { id: 'gravelhawk', name: 'Gravelhawk', cls: 'rally', level: 14, shape: S(80, 39, 0.1, 0.08, 0.42, 0.36, 0.8, 7) },
  { id: 'oldtown64', name: 'Oldtown 64', cls: 'retro', level: 7, shape: S(82, 38, 0.16, 0.14, 0.44, 0.3, 0.72, 16) },
  { id: 'chromella', name: 'Chromella', cls: 'retro', level: 16, shape: S(86, 38, 0.2, 0.18, 0.46, 0.28, 0.7, 17) },
  { id: 'vortexaGT', name: 'Vortexa GT', cls: 'supercar', level: 10, shape: S(92, 38, 0.36, 0.12, 0.5, 0.24, 0.66, 6) },
  { id: 'zephyrion', name: 'Zephyrion', cls: 'supercar', level: 20, shape: S(94, 39, 0.4, 0.14, 0.5, 0.22, 0.64, 5) },
  { id: 'nebulonX', name: 'Nebulon X', cls: 'hypercar', level: 25, shape: S(96, 37, 0.44, 0.18, 0.52, 0.2, 0.58, 6) },
  { id: 'qudraHyper', name: 'Qudra Hyper', cls: 'hypercar', level: 32, shape: S(97, 38, 0.46, 0.2, 0.52, 0.2, 0.56, 6) },
  { id: 'neonFlux', name: 'Neon Flux', cls: 'concept', level: 38, shape: S(94, 34, 0.5, 0.3, 0.48, 0.3, 0.6, 12) },
  { id: 'qZero', name: 'Q-Zero', cls: 'concept', level: 45, shape: S(98, 36, 0.5, 0.26, 0.5, 0.26, 0.58, 10) },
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

/** Top-down car art as an SVG string (facing right). Used by the garage and the race canvas. */
export function carSvg(car: CarDef, look: CarLook, opts: { ghost?: boolean; flames?: boolean } = {}): string {
  const { len, wid, nose, tail, cabinX, cabinLen, cabinWid, r } = car.shape;
  const x0 = (100 - len) / 2;
  const y0 = (50 - wid) / 2;
  const x1 = x0 + len;
  const y1 = y0 + wid;
  const nIn = wid * nose * 0.5;
  const tIn = wid * tail * 0.5;
  const body = `M${x0 + r},${y0 + tIn} L${x1 - r * 1.4},${y0 + nIn} Q${x1},${y0 + nIn} ${x1},${25 - wid * 0.12} L${x1},${25 + wid * 0.12} Q${x1},${y1 - nIn} ${x1 - r * 1.4},${y1 - nIn} L${x0 + r},${y1 - tIn} Q${x0},${y1 - tIn} ${x0},${y1 - tIn - r} L${x0},${y0 + tIn + r} Q${x0},${y0 + tIn} ${x0 + r},${y0 + tIn} Z`;
  const paint = look.paint;
  const id = `g${car.id}${look.finish}${paint.slice(1)}`;
  let fill = paint;
  let defs = '';
  if (look.finish === 'metallic') {
    defs = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(paint, 0.35)}"/><stop offset="0.5" stop-color="${paint}"/><stop offset="1" stop-color="${shade(paint, -0.35)}"/></linearGradient>`;
    fill = `url(#${id})`;
  } else if (look.finish === 'chrome') {
    defs = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="${shade(paint, 0.5)}"/><stop offset="0.55" stop-color="${shade(paint, -0.4)}"/><stop offset="0.8" stop-color="${shade(paint, 0.6)}"/><stop offset="1" stop-color="#ffffff"/></linearGradient>`;
    fill = `url(#${id})`;
  } else if (look.finish === 'matte') {
    fill = shade(paint, -0.15);
  }
  const cabW = wid * cabinWid;
  const cabL = len * cabinLen;
  const cabX = x0 + len * cabinX - cabL / 2;
  const wheel = (wx: number, top: boolean) =>
    `<rect x="${wx}" y="${top ? y0 - 2.5 : y1 - 3.5}" width="13" height="6" rx="2" fill="#111"/>`;
  const mk = look.version;
  const parts: string[] = [];
  if (look.underglow) parts.push(`<ellipse cx="50" cy="25" rx="${len / 2 + 4}" ry="${wid / 2 + 5}" fill="${look.underglow}" opacity="0.45" filter="url(#blur${id})"/>`);
  parts.push(wheel(x0 + len * 0.14, true), wheel(x0 + len * 0.14, false), wheel(x1 - len * 0.3, true), wheel(x1 - len * 0.3, false));
  if (mk >= 3 && opts.flames !== false) {
    parts.push(`<path d="M${x0},${25 - 4} L${x0 - 7},${25 - 2} L${x0},${25} Z" fill="#ff9800"/><path d="M${x0},${25 + 4} L${x0 - 7},${25 + 2} L${x0},${25} Z" fill="#ffc107"/>`);
  }
  parts.push(`<path d="${body}" fill="${fill}" stroke="${shade(paint, -0.55)}" stroke-width="1.2"/>`);
  if (mk >= 2) {
    // body kit: side skirts and a rear spoiler
    parts.push(`<rect x="${x0 + len * 0.2}" y="${y0 - 0.5}" width="${len * 0.55}" height="2.2" rx="1" fill="${shade(paint, -0.5)}"/>`);
    parts.push(`<rect x="${x0 + len * 0.2}" y="${y1 - 1.7}" width="${len * 0.55}" height="2.2" rx="1" fill="${shade(paint, -0.5)}"/>`);
    parts.push(`<rect x="${x0 - 1}" y="${y0 + 2}" width="5" height="${wid - 4}" rx="1.5" fill="${shade(paint, -0.6)}"/>`);
  }
  if (look.finish === 'gloss' || look.finish === 'metallic') {
    parts.push(`<path d="M${x0 + len * 0.12},${y0 + wid * 0.22} L${x1 - len * 0.2},${y0 + wid * 0.2}" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="0.35"/>`);
  }
  // cabin and windows
  parts.push(`<rect x="${cabX}" y="${25 - cabW / 2}" width="${cabL}" height="${cabW}" rx="${Math.min(8, cabW / 3)}" fill="${shade(paint, -0.3)}"/>`);
  parts.push(`<rect x="${cabX + cabL * 0.62}" y="${25 - cabW / 2 + 2}" width="${cabL * 0.3}" height="${cabW - 4}" rx="3" fill="#9ad7ff" opacity="0.85"/>`);
  parts.push(`<rect x="${cabX + cabL * 0.06}" y="${25 - cabW / 2 + 3}" width="${cabL * 0.16}" height="${cabW - 6}" rx="2" fill="#6bb6e6" opacity="0.8"/>`);
  if (car.cls === 'rally') parts.push(`<rect x="${cabX + cabL * 0.25}" y="${25 - cabW / 2 + 3}" width="${cabL * 0.32}" height="${cabW - 6}" fill="none" stroke="#333" stroke-width="1.4"/>`);
  if (car.cls === 'muscle' || car.cls === 'retro') {
    parts.push(`<rect x="${x0 + 2}" y="${25 - 3}" width="${len - 4}" height="2.2" fill="#fff" opacity="0.8"/><rect x="${x0 + 2}" y="${25 + 1}" width="${len - 4}" height="2.2" fill="#fff" opacity="0.8"/>`);
  }
  if (mk >= 3) parts.push(`<line x1="${x0 + len * 0.15}" y1="${y0 + 3}" x2="${x1 - len * 0.15}" y2="${y0 + nIn + 3}" stroke="#22d3ee" stroke-width="1.3"/><line x1="${x0 + len * 0.15}" y1="${y1 - 3}" x2="${x1 - len * 0.15}" y2="${y1 - nIn - 3}" stroke="#22d3ee" stroke-width="1.3"/>`);
  if (look.decal) parts.push(`<circle cx="${x0 + len * 0.22}" cy="25" r="5" fill="#fff" opacity="0.9"/><text x="${x0 + len * 0.22}" y="27.5" font-size="7" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#111">★</text>`);
  // lights
  parts.push(`<rect x="${x1 - 3.5}" y="${y0 + nIn + 3}" width="3" height="6" rx="1.5" fill="#fffbe6"/><rect x="${x1 - 3.5}" y="${y1 - nIn - 9}" width="3" height="6" rx="1.5" fill="#fffbe6"/>`);
  parts.push(`<rect x="${x0 + 0.5}" y="${y0 + tIn + 3}" width="2.5" height="6" rx="1" fill="#ff1744"/><rect x="${x0 + 0.5}" y="${y1 - tIn - 9}" width="2.5" height="6" rx="1" fill="#ff1744"/>`);
  const neon = look.finish === 'neon' ? `<path d="${body}" fill="none" stroke="${shade(paint, 0.5)}" stroke-width="2.5" filter="url(#blur${id})"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -5 120 60" width="120" height="60"${opts.ghost ? ' opacity="0.45"' : ''}><defs>${defs}<filter id="blur${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>${parts.join('')}${neon}</svg>`;
}

export function carDataUrl(car: CarDef, look: CarLook, opts?: { ghost?: boolean }): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(carSvg(car, look, opts))}`;
}
