import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { PLACEMENT, PRACTICE_MINUTES, XP } from '../../config/game';
import { dueKeys, worstKeys } from '../../db/learning';
import { mixText, sentenceText, SENTENCES, topWordsText, wordsText } from '../../engine/curriculum/generators';
import { createRng } from '../../engine/curriculum/rng';
import { KEYS } from '../../engine/typing/fingerMap';
import { dayKey } from '../../engine/progress/levels';
import { useProfile } from '../../stores/app';
import { Button, Card, Page, Segmented } from '../../ui/kit';
import { learnedSoFar, useLessonProgress } from '../learn/progress';
import { formatTime } from '../learn/lessonText';
import { applyPlacement, bestFor, placementLevel, savePractice, type PracticeSaved } from './save';
import { TypingRun, type RunResult } from './TypingRun';

type Mode = 'review' | 'weak' | 'words' | 'sentences' | 'timed' | 'custom' | 'placement';
type Level = 'easy' | 'medium' | 'hard';

interface Run {
  mode: Mode;
  makeText: () => string;
  timeLimitMs?: number;
  refId: string;
  keys: string[];
}

/** Characters that can be typed on the US keyboard (custom text is filtered to these). */
const TYPEABLE = new Set([' ', ...KEYS.flatMap((k) => [k.base, k.shift ?? '']).filter((c) => c.length === 1)]);

export function cleanCustom(text: string): { text: string; removed: boolean } {
  const normal = text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  const kept = [...normal].filter((c) => TYPEABLE.has(c)).join('').replace(/ {2,}/g, ' ');
  return { text: kept, removed: kept.length !== normal.length };
}

export default function Practice() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams();
  const profile = useProfile();
  const progress = useLessonProgress(profile?.id);
  const [run, setRun] = useState<Run | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<(RunResult & PracticeSaved & { mode: Mode }) | null>(null);
  const [level, setLevel] = useState<Level>('easy');
  const [top, setTop] = useState('100');
  const [minutes, setMinutes] = useState('1');
  const [custom, setCustom] = useState('');
  const [customMsg, setCustomMsg] = useState('');
  const [placement, setPlacement] = useState<0 | 1 | 2 | null>(null);
  const [autoStarted, setAutoStarted] = useState(false);

  const due = useLiveQuery(async () => (profile ? dueKeys(profile.id) : []), [profile?.id]);
  const timedBest = useLiveQuery(
    async () => (profile ? bestFor(profile.id, 'test', `timed-${minutes}`) : undefined),
    [profile?.id, minutes],
  );
  const xpToday = profile?.practiceXpDay === dayKey() ? (profile.practiceXpToday ?? 0) : 0;

  if (!profile || !progress || due === undefined) return <Page title={t('common.loading')}>{null}</Page>;
  const learned = learnedSoFar(progress);

  const start = async (mode: Mode) => {
    const rng = createRng();
    const ctx = { rng, learned, focus: learned };
    let r: Run;
    switch (mode) {
      case 'review': {
        const keys = due.length ? due.slice(0, 8) : [];
        if (!keys.length) return;
        r = { mode, refId: 'review', keys, makeText: () => `${mixText({ ...ctx, focus: keys }, 60)} ${wordsText({ ...ctx, focus: keys }, 60)}` };
        break;
      }
      case 'weak': {
        const keys = await worstKeys(profile.id, learned);
        r = { mode, refId: 'weak', keys, makeText: () => `${mixText({ ...ctx, focus: keys }, 60)} ${wordsText({ ...ctx, focus: keys }, 90)}` };
        break;
      }
      case 'words':
        r = { mode, refId: `words-${top}`, keys: [], makeText: () => topWordsText(ctx, Number(top), 150) };
        break;
      case 'sentences':
        r = { mode, refId: `sentences-${level}`, keys: [], makeText: () => sentenceText({ ...ctx, learned: [...TYPEABLE] }, SENTENCES[level], 160) };
        break;
      case 'timed':
        r = {
          mode,
          refId: `timed-${minutes}`,
          keys: [],
          timeLimitMs: Number(minutes) * 60000,
          makeText: () => sentenceText({ ...ctx, learned: [...TYPEABLE] }, [...SENTENCES.easy, ...SENTENCES.medium], 200),
        };
        break;
      case 'custom': {
        const c = cleanCustom(custom);
        if (c.text.length < 20) {
          setCustomMsg(t('practice.customTooShort'));
          return;
        }
        setCustomMsg(c.removed ? t('practice.customBadChars') : '');
        r = { mode, refId: 'custom', keys: [], makeText: () => c.text };
        break;
      }
      case 'placement':
        r = {
          mode,
          refId: 'placement',
          keys: [],
          timeLimitMs: PLACEMENT.durationMs,
          makeText: () => sentenceText({ ...ctx, learned: [...TYPEABLE] }, SENTENCES.easy, 200),
        };
        break;
    }
    setResult(null);
    setPlacement(null);
    setRun(r);
    setRunKey((k) => k + 1);
  };

  // /practice/weak (from a lesson result) and /practice/review (from Home) start right away.
  if (!autoStarted && !run && (params.mode === 'weak' || params.mode === 'review' || params.mode === 'placement')) {
    setAutoStarted(true);
    void start(params.mode);
  }

  const onDone = async (r: RunResult) => {
    if (!run) return;
    const dbMode = run.mode === 'review' ? 'review' : run.mode === 'timed' || run.mode === 'placement' ? 'test' : 'practice';
    const saved = await savePractice(profile.id, dbMode, run.refId, r, run.keys);
    if (run.mode === 'placement') setPlacement(placementLevel(r.wpm, r.acc));
    setResult({ ...r, ...saved, mode: run.mode });
  };

  if (run && !result) {
    return (
      <Page title={t(run.mode === 'placement' ? 'placement.title' : `practice.${run.mode}`)} back="/practice" wide>
        {run.mode === 'placement' && <p className="mb-3 text-center text-muted">{t('placement.intro')}</p>}
        <TypingRun key={runKey} makeText={run.makeText} timeLimitMs={run.timeLimitMs} onDone={(r) => void onDone(r)} onExit={() => setRun(null)} />
      </Page>
    );
  }

  if (run && result) {
    return (
      <Page title={t('practice.done')} back="/practice">
        <Card className="text-center">
          <div data-testid="practice-result" className="mb-4 grid grid-cols-3 gap-3">
            <Fact label={t('result.wpm')} value={`${result.wpm} WPM`} />
            <Fact label={t('result.accuracy')} value={`${result.acc}%`} />
            <Fact label={t('result.time')} value={formatTime(result.durationMs)} />
          </div>
          {result.newBest && result.mode === 'timed' && <p className="mb-2 text-xl font-bold text-accent">🏆 {t('practice.newBest')}</p>}
          {result.xp > 0 && <p className="mb-4 font-semibold">{t('result.xp', { xp: result.xp })}</p>}
          {placement !== null && (
            <div className="mb-4">
              <p className="mb-3 text-lg font-semibold">
                {placement === 2 ? t('placement.skip2') : placement === 1 ? t('placement.skip1') : t('placement.none')}
              </p>
              {placement > 0 && (
                <div className="flex justify-center gap-3">
                  <Button onClick={() => navigate('/learn')}>{t('placement.noThanks')}</Button>
                  <Button
                    variant="primary"
                    onClick={async () => {
                      await applyPlacement(profile.id, placement as 1 | 2);
                      navigate('/learn');
                    }}
                  >
                    {t('placement.apply')}
                  </Button>
                </div>
              )}
            </div>
          )}
          <div className="flex justify-center gap-3">
            <Button onClick={() => setRun(null)}>{t('practice.back')}</Button>
            <Button variant="primary" autoFocus onClick={() => void start(run.mode)}>
              ↻ {t('practice.again')}
            </Button>
          </div>
        </Card>
      </Page>
    );
  }

  return (
    <Page title={t('practice.title')} back="/home" wide>
      <p className="mb-4 text-sm text-muted">{t('practice.xpToday', { xp: xpToday, max: XP.practiceMaxPerDay })}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Tile icon="🔁" title={t('practice.daily')} help={t('practice.dailyHelp', { xp: XP.dailyReview })}>
          <p className="mb-3 font-semibold">{due.length ? t('practice.dailyDue', { count: due.length }) : t('practice.nothingDue')}</p>
          <Button variant="primary" disabled={!due.length} onClick={() => void start('review')} data-testid="start-review">
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="🎯" title={t('practice.weak')} help={t('practice.weakHelp')}>
          <Button variant="primary" onClick={() => void start('weak')} data-testid="start-weak">
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="🔤" title={t('practice.words')} help={t('practice.wordsHelp')}>
          <Segmented
            label={t('practice.words')}
            value={top}
            onChange={setTop}
            options={['100', '300', '1000'].map((n) => ({ value: n, label: t('practice.topN', { n }) }))}
          />
          <Button className="mt-3" variant="primary" onClick={() => void start('words')} data-testid="start-words">
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="📖" title={t('practice.sentences')} help={t('practice.sentencesHelp')}>
          <Segmented
            label={t('practice.sentences')}
            value={level}
            onChange={setLevel}
            options={(['easy', 'medium', 'hard'] as const).map((l) => ({ value: l, label: t(`practice.levels.${l}`) }))}
          />
          <Button className="mt-3" variant="primary" onClick={() => void start('sentences')}>
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="⏱" title={t('practice.timed')} help={t('practice.timedHelp')}>
          <Segmented
            label={t('practice.timed')}
            value={minutes}
            onChange={setMinutes}
            options={PRACTICE_MINUTES.map((m) => ({ value: String(m), label: t('practice.minutes', { count: m }) }))}
          />
          <p className="mt-2 text-sm text-muted">
            {timedBest ? t('practice.best', { wpm: timedBest.wpm, acc: timedBest.acc }) : t('practice.noBest')}
          </p>
          <Button className="mt-3" variant="primary" onClick={() => void start('timed')} data-testid="start-timed">
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="✍️" title={t('practice.custom')} help={t('practice.customHelp')}>
          <textarea
            className="h-24 w-full rounded-xl border border-border bg-surface2 p-2"
            placeholder={t('practice.customPlaceholder')}
            value={custom}
            maxLength={2000}
            onChange={(e) => setCustom(e.target.value)}
            aria-label={t('practice.custom')}
          />
          {customMsg && <p className="text-sm text-error">{customMsg}</p>}
          <Button className="mt-2" variant="primary" onClick={() => void start('custom')}>
            {t('common.start')}
          </Button>
        </Tile>
        <Tile icon="🧭" title={t('practice.placement')} help={t('practice.placementHelp')}>
          <Button variant="primary" onClick={() => void start('placement')} data-testid="start-placement">
            {t('placement.start')}
          </Button>
        </Tile>
      </div>
    </Page>
  );
}

function Tile({ icon, title, help, children }: { icon: string; title: string; help: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-1 text-xl font-bold">
        <span aria-hidden>{icon}</span> {title}
      </h2>
      <p className="mb-3 text-sm text-muted">{help}</p>
      {children}
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface2 p-3">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-mono text-2xl font-bold">{value}</p>
    </div>
  );
}

