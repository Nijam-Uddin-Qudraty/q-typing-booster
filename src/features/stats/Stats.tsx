import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { BADGES } from '../../content/rewards';
import { db, type KeyStatRow, type SessionRow } from '../../db/db';
import { problemKeys } from '../../db/learning';
import { useUnlocks } from '../../db/unlocks';
import { charInfo, FINGER_SHAPES, fingerKind, KEYS, type Finger } from '../../engine/typing/fingerMap';
import { useProfile } from '../../stores/app';
import { Button, Card, Page } from '../../ui/kit';
import { formatTime } from '../learn/lessonText';

export default function Stats() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const data = useLiveQuery(async () => {
    if (!profile) return null;
    const [sessions, keys, lessons] = await Promise.all([
      db.sessions.where('profileId').equals(profile.id).sortBy('startedAt'),
      db.keyStats.where('profileId').equals(profile.id).toArray(),
      db.lessonProgress.where('profileId').equals(profile.id).toArray(),
    ]);
    return { sessions, keys, lessons };
  }, [profile?.id]);
  const unlocks = useUnlocks(profile?.id);

  if (!profile || !data) return <Page title={t('common.loading')}>{null}</Page>;
  const { sessions, keys, lessons } = data;
  const totalMs = sessions.reduce((s, x) => s + x.durationMs, 0);
  const last20 = sessions.slice(-20);
  const avgAcc = last20.length ? Math.round(last20.reduce((s, x) => s + x.acc, 0) / last20.length) : 0;
  const best = sessions.filter((s) => s.acc >= 90).reduce((m, s) => Math.max(m, s.wpm), 0);
  const passed = lessons.filter((l) => l.status === 'passed').length;
  const problems = problemKeys(keys)
    .filter((p) => p.score >= 0.03)
    .slice(0, 8);
  const shiftRows = sessions.filter((s) => s.wrongShiftPct > 0 || s.mode === 'lesson');
  const wrongShift = shiftRows.length ? Math.round(shiftRows.reduce((s, x) => s + x.wrongShiftPct, 0) / shiftRows.length) : 0;
  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(i18n.language === 'bn' ? 'bn-BD' : 'en-GB');

  return (
    <Page title={t('stats.title')} back="/home" wide>
      {sessions.length === 0 && keys.length === 0 ? (
        <Card>
          <p className="text-lg">{t('stats.noData')}</p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <h2 className="mb-3 text-xl font-bold">{t('stats.overview')}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="stats-overview">
              <Fact label={t('stats.totalTime')} value={formatTime(totalMs)} />
              <Fact label={t('stats.lessonsPassed')} value={String(passed)} />
              <Fact label={t('stats.bestWpm')} value={`${best} WPM`} />
              <Fact label={t('stats.avgAcc')} value={`${avgAcc}%`} />
              <Fact label={t('stats.streak')} value={`🔥 ${profile.streakDays}`} />
            </div>
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.speedChart')}</h2>
            <LineChart values={sessions.slice(-40).map((s) => s.wpm)} label={t('stats.speedChart')} />
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.accChart')}</h2>
            <LineChart values={sessions.slice(-40).map((s) => s.acc)} max={100} label={t('stats.accChart')} />
          </Card>
          <Card className="lg:col-span-2">
            <h2 className="mb-1 font-bold">{t('stats.heatmap')}</h2>
            <p className="mb-2 text-sm text-muted">{t('stats.heatmapHelp')}</p>
            <Heatmap rows={keys} problems={problems.map((p) => p.char)} />
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.problemKeys')}</h2>
            {problems.length === 0 ? (
              <p className="text-muted">{t('practice.noWeak')}</p>
            ) : (
              <>
                <ul className="mb-3 space-y-1" data-testid="problem-keys">
                  {problems.map((p) => (
                    <li key={p.char} className="flex items-center gap-3">
                      <kbd className="w-10 rounded-lg border-2 border-b-4 border-border bg-surface2 text-center font-mono text-lg font-bold">
                        {p.char}
                      </kbd>
                      <span className="flex-1">{t('stats.errorRate', { n: Math.round(p.errorRate * 100) })}</span>
                      <span className="font-mono text-sm text-muted">{Math.round(p.avgMs)} ms</span>
                    </li>
                  ))}
                </ul>
                <Button variant="primary" onClick={() => navigate('/practice/weak')}>
                  {t('stats.practiceNow')}
                </Button>
              </>
            )}
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.mixups')}</h2>
            <MixUps rows={keys} />
            <h2 className="mb-2 mt-4 font-bold">{t('stats.wrongShift')}</h2>
            <p className="font-mono text-2xl">{wrongShift}%</p>
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.fingerAcc')}</h2>
            <Fingers rows={keys} />
          </Card>
          <Card>
            <h2 className="mb-2 font-bold">{t('stats.badges')}</h2>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="badges">
              {BADGES.map((b) => {
                const has = unlocks?.some((u) => u.itemId === `badge:${b.id}`);
                return (
                  <li
                    key={b.id}
                    title={t(`badges.${b.id}.how`)}
                    className={`flex flex-col items-center rounded-xl border p-2 text-center text-xs ${
                      has ? 'border-accent bg-accent/10' : 'border-border opacity-50 grayscale'
                    }`}
                  >
                    <span className="text-2xl">{has ? b.icon : '🔒'}</span>
                    <span className="font-semibold">{t(`badges.${b.id}.name`)}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="lg:col-span-2">
            <h2 className="mb-2 font-bold">{t('stats.history')}</h2>
            <History rows={sessions.slice(-30).reverse()} fmtDate={fmtDate} />
          </Card>
        </div>
      )}
    </Page>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface2 p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-mono text-xl font-bold">{value}</p>
    </div>
  );
}

/** A simple line chart with dots (shapes, not only colour). */
function LineChart({ values, max, label }: { values: number[]; max?: number; label: string }) {
  const W = 400;
  const H = 140;
  if (values.length < 2) return <p className="text-muted">—</p>;
  const top = max ?? Math.max(10, ...values) * 1.1;
  const pts = values.map((v, i) => [10 + (i / (values.length - 1)) * (W - 20), H - 10 - (v / top) * (H - 20)] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
      <line x1={10} x2={W - 10} y1={H - 10} y2={H - 10} stroke="var(--border)" />
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} fill="var(--accent)" />
      ))}
      <text x={W - 10} y={14} textAnchor="end" fontSize={12} fill="var(--muted)">
        {values[values.length - 1]}
      </text>
    </svg>
  );
}

function Heatmap({ rows, problems }: { rows: KeyStatRow[]; problems: string[] }) {
  const U = 40;
  const byChar = new Map(rows.map((r) => [r.char, r]));
  const rate = (c: string) => {
    const r = byChar.get(c);
    return r && r.attempts >= 5 ? r.errors / r.attempts : null;
  };
  const keys = KEYS.filter((k) => k.row <= 3);
  return (
    <svg viewBox={`0 0 ${15 * U} ${4 * U}`} className="w-full max-w-3xl">
      {keys.map((k) => {
        const e = k.base ? rate(k.base) : null;
        const fill = e === null ? 'var(--surface2)' : `rgba(220, 50, 50, ${Math.min(0.9, 0.1 + e * 4)})`;
        return (
          <g key={k.code}>
            <rect x={k.x * U + 2} y={k.row * U + 2} width={k.w * U - 4} height={U - 4} rx={6} fill={fill} stroke="var(--border)" />
            <text x={k.x * U + (k.w * U) / 2} y={k.row * U + U / 2 + 5} textAnchor="middle" fontSize={14} fill="var(--text)" fontFamily="monospace">
              {k.base && problems.includes(k.base) ? `${k.base}✕` : (k.label ?? k.base.toUpperCase())}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MixUps({ rows }: { rows: KeyStatRow[] }) {
  const { t } = useTranslation();
  const list = rows
    .flatMap((r) => Object.entries(r.confusions ?? {}).map(([got, n]) => ({ want: r.char, got, n })))
    .filter((m) => m.n >= 3)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  if (!list.length) return <p className="text-muted">—</p>;
  const show = (c: string) => (c === ' ' ? '␣' : c);
  return (
    <ul className="space-y-1">
      {list.map((m) => (
        <li key={m.want + m.got}>
          {t('stats.mixup', { got: show(m.got), want: show(m.want) })} <span className="text-muted">×{m.n}</span>
        </li>
      ))}
    </ul>
  );
}

const FINGER_ORDER: Finger[] = [
  'left-pinky',
  'left-ring',
  'left-middle',
  'left-index',
  'right-index',
  'right-middle',
  'right-ring',
  'right-pinky',
];

function Fingers({ rows }: { rows: KeyStatRow[] }) {
  const { t } = useTranslation();
  const sum = new Map<Finger, { a: number; e: number }>();
  for (const r of rows) {
    const f = charInfo(r.char)?.key.finger;
    if (!f) continue;
    const s = sum.get(f) ?? { a: 0, e: 0 };
    s.a += r.attempts;
    s.e += r.errors;
    sum.set(f, s);
  }
  return (
    <ul className="space-y-1">
      {FINGER_ORDER.map((f) => {
        const s = sum.get(f);
        const acc = s && s.a ? Math.round(((s.a - s.e) / s.a) * 100) : null;
        return (
          <li key={f} className="flex items-center gap-2 text-sm">
            <span className="w-40 truncate">
              {FINGER_SHAPES[fingerKind(f)] === 'circle' ? '●' : FINGER_SHAPES[fingerKind(f)] === 'square' ? '■' : FINGER_SHAPES[fingerKind(f)] === 'triangle' ? '▲' : '◆'}{' '}
              {t(`fingers.${f}`)}
            </span>
            <span className="h-3 flex-1 overflow-hidden rounded bg-surface2">
              <span className="block h-full bg-accent" style={{ width: `${acc ?? 0}%` }} />
            </span>
            <span className="w-12 text-right font-mono">{acc === null ? '—' : `${acc}%`}</span>
          </li>
        );
      })}
    </ul>
  );
}

function History({ rows, fmtDate }: { rows: SessionRow[]; fmtDate: (ms: number) => string }) {
  const { t } = useTranslation();
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-muted">
          <tr>
            <th className="py-1">{t('stats.date')}</th>
            <th>{t('stats.mode')}</th>
            <th>{t('result.wpm')}</th>
            <th>{t('result.accuracy')}</th>
            <th>{t('result.time')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-t border-border">
              <td className="py-1">{fmtDate(s.startedAt)}</td>
              <td>
                {t(`stats.modes.${s.mode}`)} {s.mode === 'lesson' ? s.refId : ''}
              </td>
              <td className="font-mono">{s.wpm}</td>
              <td className="font-mono">{s.acc}%</td>
              <td className="font-mono">{formatTime(s.durationMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
