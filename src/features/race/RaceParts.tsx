import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { charInfo, fingerKind, FINGER_COLORS } from '../../engine/typing/fingerMap';
import { NITRO_WORDS } from '../../engine/typing/RaceTyping';

/** Speed zones (SPEC §8.3): the label is shown too, so colour is never the only signal. */
export function zoneOf(wpm: number): { color: string; key: string } {
  if (wpm < 20) return { color: '#94a3b8', key: 'grey' };
  if (wpm < 40) return { color: '#3b82f6', key: 'blue' };
  if (wpm < 60) return { color: '#22c55e', key: 'green' };
  if (wpm < 80) return { color: '#f97316', key: 'orange' };
  return { color: '#ef4444', key: 'red' };
}

/** Half‑circle gauge 0–150 WPM (200 once someone passes 150), needle eased over 200 ms. */
export function Speedometer({ wpm, acc, peak, nitro, max }: { wpm: number; acc: number; peak: number; nitro: number; max: number }) {
  const { t } = useTranslation();
  const top = max > 150 ? 200 : 150;
  const angle = (v: number) => Math.PI * (1 - Math.min(v, top) / top);
  const pt = (v: number, r: number) => ({ x: 100 + r * Math.cos(angle(v)), y: 100 - r * Math.sin(angle(v)) });
  const arc = (from: number, to: number) => {
    const a = pt(from, 80);
    const b = pt(to, 80);
    return `M${a.x},${a.y} A80,80 0 0 1 ${b.x},${b.y}`;
  };
  const zones = [0, 20, 40, 60, 80, top];
  const needle = pt(wpm, 70);
  const pk = pt(peak, 88);
  const pk2 = pt(peak, 74);
  return (
    <div className="flex flex-col items-center" data-testid="speedometer">
      <svg viewBox="0 0 200 118" className="w-full max-w-56" role="img" aria-label={`${wpm} WPM, ${acc}%`}>
        {zones.slice(0, -1).map((z, k) => (
          <path key={z} d={arc(z, zones[k + 1]!)} stroke={zoneOf(z).color} strokeWidth={12} fill="none" opacity={0.85} />
        ))}
        <line x1={pk.x} y1={pk.y} x2={pk2.x} y2={pk2.y} stroke="var(--text)" strokeWidth={2} />
        <line
          x1={100}
          y1={100}
          x2={needle.x}
          y2={needle.y}
          stroke="var(--text)"
          strokeWidth={4}
          strokeLinecap="round"
          style={{ transition: 'all 200ms ease-out' }}
        />
        <circle cx={100} cy={100} r={6} fill="var(--text)" />
        <text x={100} y={80} textAnchor="middle" fontSize={30} fontWeight={800} fill="var(--text)" fontFamily="JetBrains Mono, monospace">
          {wpm}
        </text>
        <text x={100} y={116} textAnchor="middle" fontSize={13} fill="var(--muted)">
          WPM · {acc}%
        </text>
      </svg>
      <div className="w-full max-w-56" title={t('race.nitro')}>
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>🔥 {t('race.nitro')}</span>
          <span>
            {nitro}/{NITRO_WORDS}
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
          <div className="h-full bg-gradient-to-r from-amber-400 to-red-500 transition-all" style={{ width: `${(nitro / NITRO_WORDS) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

/**
 * 3 lines of race text: typed text dimmed, the current word underlined, a blinking cursor,
 * and wrong letters in red with a wavy underline at the cursor.
 */
export function RaceTextBox({
  text,
  index,
  wrong,
  size,
  showFinger,
}: {
  text: string;
  index: number;
  wrong: string[];
  size: 'S' | 'M' | 'L' | 'XL';
  showFinger: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const [offset, setOffset] = useState(0);
  const fontSize = { S: '1.1rem', M: '1.35rem', L: '1.7rem', XL: '2.1rem' }[size];
  useEffect(() => {
    const c = cursor.current;
    const b = box.current;
    if (!c || !b) return;
    const lineH = c.offsetHeight || 30;
    setOffset(Math.max(0, c.offsetTop - lineH));
  }, [index, wrong.length, size]);

  const wordStart = text.lastIndexOf(' ', index - 1) + 1;
  const nextSpace = text.indexOf(' ', index);
  const wordEnd = nextSpace === -1 ? text.length : nextSpace;
  const next = text[index];
  const info = next ? charInfo(next) : undefined;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border bg-surface/70 px-4 font-mono leading-[1.8]"
      style={{ fontSize, height: `calc(${fontSize} * 1.8 * 3 + 1rem)` }}
      data-testid="race-text"
      data-text={text}
      data-index={index}
      data-wrong={wrong.length}
    >
      <div ref={box} className="relative pt-2 transition-transform duration-200" style={{ transform: `translateY(-${offset}px)` }}>
        <span className="text-muted/60">{text.slice(0, wordStart)}</span>
        <span className="text-muted/60 underline decoration-2 underline-offset-4">{text.slice(wordStart, index)}</span>
        {wrong.length > 0 && (
          <span className="rounded bg-error/25 text-error underline decoration-wavy decoration-2">
            {wrong.join('').replace(/ /g, '␣')}
          </span>
        )}
        <span ref={cursor} className="relative">
          {showFinger && info && wrong.length === 0 && (
            <span
              className="absolute -top-3 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
              style={{ background: FINGER_COLORS[fingerKind(info.key.finger)] }}
              aria-hidden
            />
          )}
          <span className="race-cursor border-l-2 border-accent" />
          <span className="underline decoration-2 underline-offset-4">{next === ' ' ? ' ' : next}</span>
        </span>
        <span className="underline decoration-2 underline-offset-4">{text.slice(index + 1, wordEnd)}</span>
        <span>{text.slice(wordEnd)}</span>
      </div>
    </div>
  );
}

export interface PositionRow {
  id: string;
  name: string;
  img: string;
  wpm: number;
  progress: number;
  place?: number;
  you?: boolean;
  ghost?: boolean;
  finished?: boolean;
}

/** Live positions: rank, name, car, WPM and a progress bar. Ranks slide when they change. */
export function Positions({ rows }: { rows: PositionRow[] }) {
  const { t } = useTranslation();
  return (
    <ol className="space-y-1.5" data-testid="positions" aria-label={t('race.positions')}>
      {rows.map((r, k) => (
        <motion.li
          layout
          key={r.id}
          className={`flex items-center gap-2 rounded-xl px-2 py-1 text-sm ${r.you ? 'border border-accent bg-accent/15 font-bold' : 'bg-surface2'}`}
        >
          <span className="w-5 text-right font-mono">{k + 1}</span>
          <img src={r.img} alt="" className="h-5 w-12 object-contain" />
          <span className="min-w-0 flex-1 truncate">
            {r.you ? t('race.you') : r.name}
            {r.ghost ? ' 👻' : ''}
            {r.finished ? ' 🏁' : ''}
          </span>
          <span className="w-10 text-right font-mono">{r.wpm}</span>
          <span className="h-1.5 w-12 overflow-hidden rounded bg-surface">
            <span className="block h-full bg-accent" style={{ width: `${Math.round(r.progress * 100)}%` }} />
          </span>
        </motion.li>
      ))}
    </ol>
  );
}

/** Start lights 3 – 2 – 1 – GO. */
export function CountdownLights({ msLeft }: { msLeft: number }) {
  const { t } = useTranslation();
  const n = Math.ceil(msLeft / 1000);
  const go = msLeft <= 0;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" data-testid="countdown" aria-live="assertive">
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-black/70 px-8 py-5">
        <div className="flex gap-3">
          {[3, 2, 1].map((k) => (
            <span
              key={k}
              className={`h-10 w-10 rounded-full border-4 border-black ${go ? 'bg-green-500' : n <= k ? 'bg-red-500' : 'bg-zinc-700'}`}
            />
          ))}
        </div>
        <span className="text-5xl font-black text-white">{go ? t('race.go') : n}</span>
      </div>
    </div>
  );
}
