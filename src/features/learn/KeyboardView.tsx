import { memo } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  FINGER_COLORS,
  FINGER_SHAPES,
  HOME_KEY,
  KEYS,
  KEY_BY_CODE,
  KEY_LABELS,
  fingerKind,
  type Finger,
  type FingerKind,
  type KeyDef,
} from '../../engine/typing/fingerMap';
import { findSkin } from '../../content/rewards';
import { useSettings } from '../../stores/app';

const U = 60; // one key unit in SVG coordinates
const W = 15 * U;
const H = 385;

export type HintLevel = 'full' | 'glow' | 'none';

interface Props {
  pressed: ReadonlySet<string>;
  targets: string[]; // key codes to glow (letter + needed Shift)
  wrongCode?: string | null;
  hint: HintLevel;
  pointTo?: string[]; // key codes the hands point at (defaults to targets)
  heldCodes?: string[]; // keys shown as "hold" (Shift)
  showBumps?: boolean;
  className?: string;
}

function center(code: string): { x: number; y: number } {
  const k = KEY_BY_CODE[code];
  if (!k) return { x: W / 2, y: 2.5 * U };
  return { x: (k.x + k.w / 2) * U, y: (k.row + 0.5) * U };
}

// Where each finger starts (the palm). The right hand mirrors the left around x = 405.
const MIRROR = 405;
const LEFT_BASES: Record<string, { x: number; y: number }> = {
  pinky: { x: 160, y: 335 },
  ring: { x: 212, y: 322 },
  middle: { x: 264, y: 318 },
  index: { x: 314, y: 326 },
  thumb: { x: 348, y: 352 },
};
const THUMB_TIP_LEFT = { x: 362, y: 266 };

function base(finger: Finger): { x: number; y: number } {
  const [hand, kind] = finger.split('-') as [string, string];
  const b = LEFT_BASES[kind] ?? LEFT_BASES.index!;
  return hand === 'left' ? b : { x: 2 * MIRROR - b.x, y: b.y };
}

function Shape({ kind, x, y, color }: { kind: FingerKind; x: number; y: number; color: string }) {
  const s = 5;
  switch (FINGER_SHAPES[kind]) {
    case 'circle':
      return <circle cx={x} cy={y} r={s} fill={color} />;
    case 'square':
      return <rect x={x - s} y={y - s} width={s * 2} height={s * 2} fill={color} />;
    case 'triangle':
      return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y + s} ${x - s - 1},${y + s}`} fill={color} />;
    case 'diamond':
      return <polygon points={`${x},${y - s - 1} ${x + s + 1},${y} ${x},${y + s + 1} ${x - s - 1},${y}`} fill={color} />;
    default:
      return <rect x={x - 9} y={y - 2.5} width={18} height={5} rx={2} fill={color} />;
  }
}

const Key = memo(function Key({
  k,
  pressed,
  target,
  wrong,
  held,
  showBumps,
  holdLabel,
}: {
  holdLabel: string;
  k: KeyDef;
  pressed: boolean;
  target: boolean;
  wrong: boolean;
  held: boolean;
  showBumps: boolean;
}) {
  const kind = fingerKind(k.finger);
  const color = FINGER_COLORS[kind];
  const x = k.x * U + 3;
  const y = k.row * U + 3;
  const w = k.w * U - 6;
  const h = U - 6;
  const isLetter = /^[a-z]$/.test(k.base);
  const label = KEY_LABELS[k.code] ?? (isLetter ? k.base.toUpperCase() : k.base);
  const down = pressed || held;
  return (
    <g transform={`translate(0 ${down ? 3 : 0})`} style={{ transition: 'transform 60ms' }}>
      <rect x={x} y={y + 3} width={w} height={h} rx={9} fill="var(--key-edge)" />
      <rect x={x} y={y} width={w} height={h} rx={9} fill="var(--key)" stroke="var(--key-edge)" />
      <rect x={x} y={y} width={w} height={h} rx={9} fill={color} opacity={0.13} />
      {target && <rect className="key-target" x={x} y={y} width={w} height={h} rx={9} fill={color} />}
      {down && <rect x={x} y={y} width={w} height={h} rx={9} fill="#000" opacity={0.22} />}
      {wrong && <rect x={x} y={y} width={w} height={h} rx={9} fill="var(--error)" opacity={0.9} />}
      {held && (
        <rect
          x={x - 3}
          y={y - 3}
          width={w + 6}
          height={h + 6}
          rx={11}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={3}
          strokeDasharray="10 5"
          style={{ animation: 'hold-ring 1s linear infinite' }}
        />
      )}
      {held && (
        <g>
          <rect x={x + w / 2 - 30} y={y - 24} width={60} height={20} rx={10} fill="var(--accent)" />
          <text x={x + w / 2} y={y - 9} textAnchor="middle" fontSize={13} fontWeight={800} fill="#0b0f1a">
            {holdLabel}
          </text>
        </g>
      )}
      {k.shift && !isLetter && (
        <text x={x + 10} y={y + 18} fontSize={13} fill="var(--key-text)" opacity={0.6}>
          {k.shift}
        </text>
      )}
      <text
        x={x + w / 2}
        y={y + h / 2 + (k.shift && !isLetter ? 9 : 7)}
        textAnchor="middle"
        fontSize={label.length > 2 ? 14 : 22}
        fontWeight={700}
        fill={target || wrong ? '#0b0f1a' : 'var(--key-text)'}
        fontFamily="var(--font-ui)"
      >
        {label}
      </text>
      {(k.code === 'KeyF' || k.code === 'KeyJ') && (
        <rect
          x={x + w / 2 - 8}
          y={y + h - 11}
          width={16}
          height={3.5}
          rx={1.75}
          fill={showBumps ? 'var(--accent)' : 'var(--key-text)'}
          opacity={showBumps ? 1 : 0.5}
        />
      )}
      {wrong && (
        <text x={x + w - 12} y={y + 17} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">
          ✕
        </text>
      )}
      {k.base && <Shape kind={kind} x={x + w - 10} y={y + h - 10} color={color} />}
    </g>
  );
});

function Hands({ pointTo, active }: { pointTo: string[]; active: Set<Finger> }) {
  const fingers: Finger[] = [
    'left-pinky',
    'left-ring',
    'left-middle',
    'left-index',
    'right-index',
    'right-middle',
    'right-ring',
    'right-pinky',
  ];
  const tipFor = (f: Finger) => {
    const code = pointTo.find((c) => KEY_BY_CODE[c]?.finger === f);
    return center(code ?? HOME_KEY[f]);
  };
  const thumbs = (['left', 'right'] as const).map((hand) => {
    const b = LEFT_BASES.thumb!;
    const tp = THUMB_TIP_LEFT;
    return {
      hand,
      base: hand === 'left' ? b : { x: 2 * MIRROR - b.x, y: b.y },
      tip: hand === 'left' ? tp : { x: 2 * MIRROR - tp.x, y: tp.y },
    };
  });
  const spaceActive = active.has('thumb');
  return (
    <g pointerEvents="none">
      {(['left', 'right'] as const).map((hand) => (
        <ellipse
          key={hand}
          cx={hand === 'left' ? 248 : 2 * MIRROR - 248}
          cy={366}
          rx={112}
          ry={40}
          fill="var(--hand)"
          opacity={0.28}
        />
      ))}
      {thumbs.map(({ hand, base: b, tip }) => (
        <motion.line
          key={hand}
          x1={b.x}
          y1={b.y}
          initial={false}
          animate={{ x2: tip.x, y2: tip.y }}
          stroke={spaceActive && hand === 'right' ? FINGER_COLORS.thumb : 'var(--hand)'}
          strokeWidth={30}
          strokeLinecap="round"
          opacity={spaceActive && hand === 'right' ? 0.8 : 0.3}
        />
      ))}
      {fingers.map((f) => {
        const b = base(f);
        const tip = tipFor(f);
        const on = active.has(f);
        return (
          <motion.line
            key={f}
            x1={b.x}
            y1={b.y}
            initial={false}
            animate={{ x2: tip.x, y2: tip.y }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            stroke={on ? FINGER_COLORS[fingerKind(f)] : 'var(--hand)'}
            strokeWidth={on ? 32 : 28}
            strokeLinecap="round"
            opacity={on ? 0.8 : 0.3}
          />
        );
      })}
    </g>
  );
}

export function KeyboardView({
  pressed,
  targets,
  wrongCode,
  hint,
  pointTo,
  heldCodes = [],
  showBumps = false,
  className = '',
}: Props) {
  const { t } = useTranslation();
  const skin = findSkin(useSettings().skin);
  const skinVars = (skin.key
    ? { '--key': skin.key, '--key-edge': skin.edge, '--key-text': skin.text }
    : {}) as React.CSSProperties;
  const glow = hint !== 'none';
  const point = pointTo ?? targets;
  const active = new Set<Finger>(
    point.map((c) => KEY_BY_CODE[c]?.finger).filter((f): f is Finger => !!f),
  );
  return (
    <div className={className} style={skinVars}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto block h-auto w-full select-none"
        style={{ maxHeight: 'max(12rem, calc(100dvh - 25rem))' }}
        role="img"
        aria-label={t('keys.keyboard')}
      >
        {KEYS.map((k) => (
          <Key
            key={k.code}
            k={k}
            pressed={pressed.has(k.code)}
            target={glow && targets.includes(k.code)}
            wrong={wrongCode === k.code}
            held={heldCodes.includes(k.code)}
            showBumps={showBumps}
            holdLabel={t('lesson.hold')}
          />
        ))}
        {hint === 'full' && <Hands pointTo={point} active={active} />}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted" aria-label={t('fingers.legend')}>
        {(['pinky', 'ring', 'middle', 'index', 'thumb'] as FingerKind[]).map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
              <Shape kind={kind} x={0} y={0} color={FINGER_COLORS[kind]} />
            </svg>
            {t(`fingers.short.${kind}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
