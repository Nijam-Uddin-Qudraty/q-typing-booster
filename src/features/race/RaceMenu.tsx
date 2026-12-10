import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CHAPTERS } from '../../content/curriculum';
import { DEFAULT_LOOK, findCar } from '../../content/cars';
import { db } from '../../db/db';
import { BOT_LEVELS, quickRaceSpeeds, type BotLevel } from '../../engine/race/bots';
import { LENGTHS, TEXT_TYPES, TRACKS, type RoomSettings } from '../../engine/race/protocol';
import { canHost } from '../../engine/platform';
import { levelFromXp } from '../../engine/progress/levels';
import { useProfile, useSettings } from '../../stores/app';
import { Button, Card, Page, ProgressBar, Segmented } from '../../ui/kit';
import { chapterComplete, useLessonProgress } from '../learn/progress';
import { RaceSession } from './RaceSession';
import { averageWpm } from './save';
import { createSoloRace, type SoloRace } from './solo';

type Opponents = 'quick' | 'custom' | 'ghost';

export default function RaceMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const settings = useSettings();
  const progress = useLessonProgress(profile?.id);
  const [textType, setTextType] = useState<RoomSettings['textType']>('words');
  const [length, setLength] = useState<RoomSettings['length']>('short');
  const [trackId, setTrackId] = useState<RoomSettings['trackId']>('neon');
  const [rounds, setRounds] = useState<'0' | '3' | '5' | '7'>('0');
  const [opponents, setOpponents] = useState<Opponents>('quick');
  const [botCount, setBotCount] = useState('3');
  const [botLevel, setBotLevel] = useState<BotLevel>('amateur');
  const [custom, setCustom] = useState('');
  const [race, setRace] = useState<SoloRace | null>(null);
  const raceRef = useRef<SoloRace | null>(null);
  const ghost = useLiveQuery(
    async () => (profile ? db.ghosts.get([profile.id, textType, length]) : undefined),
    [profile?.id, textType, length],
  );

  useEffect(() => () => raceRef.current?.dispose(), []);

  if (!profile || !progress) return null;
  const level = levelFromXp(profile.xp).level;
  const ch4 = CHAPTERS[4]!;
  if (!chapterComplete(4, progress)) {
    const done = ch4.lessons.filter((l) => progress.get(l.id)?.status).length;
    return (
      <Page title={t('home.race')} back="/home">
        <Card className="text-center">
          <p className="mb-3 text-5xl">🔒</p>
          <p className="mb-4 text-lg font-semibold">{t('home.raceLocked')}</p>
          <ProgressBar value={done / ch4.lessons.length} />
          <Button className="mt-4" variant="primary" onClick={() => navigate('/learn')}>
            {t('home.learn')}
          </Button>
        </Card>
      </Page>
    );
  }

  const begin = async () => {
    const car = findCar(profile.equippedCarId ?? 'bimo');
    const look = profile.carPaint ?? DEFAULT_LOOK;
    const settingsForRoom: RoomSettings = {
      roomName: profile.name,
      maxPlayers: 8,
      textType: opponents === 'ghost' ? textType : textType,
      length,
      trackId,
      rounds: Number(rounds) as RoomSettings['rounds'],
      customText: textType === 'custom' ? custom : undefined,
    };
    const avg = await averageWpm(profile.id);
    const botWpms =
      opponents === 'quick'
        ? quickRaceSpeeds(avg)
        : opponents === 'custom'
          ? Array.from({ length: Number(botCount) }, () => BOT_LEVELS[botLevel])
          : [];
    const r = createSoloRace({
      settings: settingsForRoom,
      me: { clientId: profile.id, name: profile.name.slice(0, 16), carId: car.id, paint: look.paint, mk: look.version, device: 'desktop' },
      botWpms,
      lang: settings.language,
      ghost: opponents === 'ghost' ? ghost : undefined,
      ghostName: t('race.yourBest'),
    });
    raceRef.current?.dispose();
    raceRef.current = r;
    setRace(r);
    r.start();
  };

  if (race) {
    return (
      <div className="h-dvh">
        <RaceSession
          key={race.me.state.playerId ?? 'solo'}
          client={race.me}
          roomType="solo"
          level={level}
          canControl
          onRaceAgain={() => race.start()}
          onNextRound={Number(rounds) ? () => race.start() : undefined}
          onSettings={() => {
            race.dispose();
            raceRef.current = null;
            setRace(null);
          }}
          onLeave={() => {
            race.dispose();
            raceRef.current = null;
            navigate('/home');
          }}
        />
      </div>
    );
  }

  return (
    <Page title={t('home.race')} back="/home" wide>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <h2 className="text-xl font-bold">🤖 {t('race.solo')}</h2>
          <div>
            <p className="mb-2 text-sm font-semibold">{t('race.opponents')}</p>
            <Segmented
              label={t('race.opponents')}
              value={opponents}
              onChange={setOpponents}
              options={(['quick', 'custom', 'ghost'] as const).map((v) => ({ value: v, label: t(`race.opp.${v}`) }))}
            />
            <p className="mt-1 text-sm text-muted">{t(`race.oppHelp.${opponents}`)}</p>
          </div>
          {opponents === 'custom' && (
            <div className="flex flex-wrap gap-4">
              <div>
                <p className="mb-1 text-sm">{t('race.botCount')}</p>
                <Segmented label={t('race.botCount')} value={botCount} onChange={setBotCount} options={['1', '2', '3', '5', '7'].map((v) => ({ value: v, label: v }))} />
              </div>
              <div>
                <p className="mb-1 text-sm">{t('race.botLevel')}</p>
                <Segmented
                  label={t('race.botLevel')}
                  value={botLevel}
                  onChange={setBotLevel}
                  options={(Object.keys(BOT_LEVELS) as BotLevel[]).map((v) => ({ value: v, label: `${t(`race.levels.${v}`)} (${BOT_LEVELS[v]})` }))}
                />
              </div>
            </div>
          )}
          {opponents === 'ghost' && !ghost && <p className="rounded-xl bg-surface2 p-3">ℹ {t('race.noGhost')}</p>}
          <div>
            <p className="mb-1 text-sm font-semibold">{t('race.textType')}</p>
            <Segmented label={t('race.textType')} value={textType} onChange={setTextType} options={TEXT_TYPES.filter((v) => v !== 'custom' || opponents !== 'ghost').map((v) => ({ value: v, label: t(`race.types.${v}`) }))} />
          </div>
          {textType === 'custom' && (
            <textarea
              className="h-20 w-full rounded-xl border border-border bg-surface2 p-2"
              maxLength={600}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={t('practice.customPlaceholder')}
              aria-label={t('race.types.custom')}
            />
          )}
          <div className="flex flex-wrap gap-4">
            <div>
              <p className="mb-1 text-sm font-semibold">{t('race.length')}</p>
              <Segmented label={t('race.length')} value={length} onChange={setLength} options={LENGTHS.map((v) => ({ value: v, label: t(`race.lengths.${v}`) }))} />
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">{t('race.trackLabel')}</p>
              <Segmented label={t('race.trackLabel')} value={trackId} onChange={setTrackId} options={TRACKS.map((v) => ({ value: v, label: t(`race.tracks.${v}`) }))} />
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">{t('race.championship')}</p>
              <Segmented
                label={t('race.championship')}
                value={rounds}
                onChange={setRounds}
                options={(['0', '3', '5', '7'] as const).map((v) => ({ value: v, label: v === '0' ? t('race.off') : t('race.rounds', { n: v }) }))}
              />
            </div>
          </div>
          <Button variant="primary" className="px-8 text-lg" disabled={opponents === 'ghost' && !ghost} onClick={() => void begin()} data-testid="start-race">
            🏁 {t('race.start')}
          </Button>
        </Card>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 text-xl font-bold">📡 {t('race.lan')}</h2>
            <p className="mb-3 text-sm text-muted">{t('race.lanHelp')}</p>
            <div className="flex flex-wrap gap-2">
              {canHost() && (
                <Button onClick={() => navigate('/race/host')} data-testid="host-room">
                  {t('race.host')}
                </Button>
              )}
              <Button onClick={() => navigate('/race/join')}>{t('race.join')}</Button>
            </div>
          </Card>
          <Card>
            <h2 className="mb-2 text-xl font-bold">🚗 {t('home.garage')}</h2>
            <Button onClick={() => navigate('/garage')}>{t('race.openGarage')}</Button>
          </Card>
          <HallOfFame textType={textType} length={length} />
        </div>
      </div>
    </Page>
  );
}

function HallOfFame({ textType, length }: { textType: string; length: string }) {
  const { t } = useTranslation();
  const rows = useLiveQuery(
    async () => (await db.hallOfFame.where('[textType+length]').equals([textType, length]).toArray()).sort((a, b) => b.wpm - a.wpm),
    [textType, length],
  );
  return (
    <Card>
      <h2 className="mb-2 text-xl font-bold">🏆 {t('race.hallOfFame')}</h2>
      <p className="mb-2 text-xs text-muted">
        {t(`race.types.${textType}`)} · {t(`race.lengths.${length}`)}
      </p>
      {!rows?.length ? (
        <p className="text-muted">—</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {rows.map((r, k) => (
            <li key={r.id} className="flex gap-2">
              <span className="w-5 text-right">{k + 1}.</span>
              <span className="flex-1 truncate">{r.name}</span>
              <span className="font-mono">{r.wpm} WPM</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
