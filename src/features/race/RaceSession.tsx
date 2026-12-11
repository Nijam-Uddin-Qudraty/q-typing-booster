import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { KeyboardGate } from '../keyboard/KeyboardGate';
import { useKeyboard } from '../../engine/platform/keyboard';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { carArt, DEFAULT_LOOK, findCar, type CarArt } from '../../content/cars';
import type { CarLook } from '../../db/db';
import type { NewUnlock } from '../../db/unlocks';
import { audio } from '../../engine/audio/AudioEngine';
import type { ClientState, RaceClient } from '../../engine/race/RaceClient';
import type { PlayerInfo, ResultRow } from '../../engine/race/protocol';
import { RaceTyping } from '../../engine/typing/RaceTyping';
import { useKeys } from '../../engine/typing/useKeys';
import { useProfile, useSettings } from '../../stores/app';
import { Button, Card, Segmented, Toggle } from '../../ui/kit';
import { formatTime } from '../learn/lessonText';
import { GiftBox } from '../rewards/GiftBox';
import { CountdownLights, Positions, RaceTextBox, Speedometer, type PositionRow } from './RaceParts';
import { saveRace, type RaceSaved } from './save';
import { laneFor } from './tracks';
import { TrackCanvas, type CarOnTrack } from './TrackCanvas';

type TextSize = 'S' | 'M' | 'L' | 'XL';
const PREFS_KEY = 'qtb.racePrefs';

function loadPrefs(level: number): { size: TextSize; finger: boolean; focus: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    if (p) return p;
  } catch {
    // ignore
  }
  return { size: 'M', finger: level < 10, focus: false };
}

export function useClientState(client: RaceClient): ClientState {
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => client.subscribe(() => bump()), [client]);
  return client.state;
}

/**
 * The race itself (SPEC §8.3–8.5): track, speedometer, text box, positions, countdown and results.
 * Works the same for Solo and LAN races: it only talks to a RaceClient.
 */
export function RaceSession({
  client,
  roomType,
  level,
  canControl,
  onRaceAgain,
  onNextRound,
  onLeave,
  onSettings,
}: {
  client: RaceClient;
  roomType: 'solo' | 'lan' | 'teacher';
  level: number;
  canControl: boolean;
  onRaceAgain: () => void;
  onNextRound?: () => void;
  onLeave: () => void;
  onSettings?: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const profile = useProfile();
  const state = useClientState(client);
  const [prefs, setPrefs] = useState(() => loadPrefs(level));
  const [typing, setTyping] = useState<RaceTyping | null>(null);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [now, setNow] = useState(() => Date.now());
  const [nitroUntil, setNitroUntil] = useState(0);
  const [peak, setPeak] = useState(0);
  const [saved, setSaved] = useState<RaceSaved | null>(null);
  const [gifts, setGifts] = useState<NewUnlock[]>([]);
  const [podiumDone, setPodiumDone] = useState(false);
  const beeped = useRef(new Set<number>());
  const savedRound = useRef<string>('');

  useEffect(() => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)), [prefs]);

  // Keyboard status goes to the host, so others see "⚠ keyboard" (SPEC §2.1).
  const kbd = useKeyboard((k) => k.status.physical);
  useEffect(() => {
    if (kbd !== 'unknown' && roomType !== 'solo') client.keyboard(kbd === 'connected');
  }, [kbd, client, roomType]);

  // New countdown → new text.
  const race = state.race;
  useEffect(() => {
    if (!race) return;
    setTyping(new RaceTyping(race.text));
    setPeak(0);
    setSaved(null);
    setPodiumDone(false);
    beeped.current.clear();
  }, [race]);

  // A clock for the countdown, live WPM and the engine hum.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  const me = state.playerId;
  const meInfo = state.room?.players.find((p) => p.id === me);
  // Late joiners watch this race and join the next one (SPEC §8.4 rule 7).
  const watching = roomType !== 'solo' && !!meInfo?.spectator && !!state.race;
  const msToGo = race ? race.goAtLocal - now : 0;
  const racing = state.room?.state === 'racing' || (state.room?.state === 'countdown' && msToGo <= 0);
  const results = state.results && race && state.results.round === race.round ? state.results : undefined;

  // Countdown beeps: 3 low, then 1 high at GO.
  useEffect(() => {
    if (!race || results) return;
    const n = Math.ceil(msToGo / 1000);
    if (n >= 1 && n <= 3 && !beeped.current.has(n)) {
      beeped.current.add(n);
      audio.effect('beepLow');
    }
    if (msToGo <= 0 && !beeped.current.has(0)) {
      beeped.current.add(0);
      audio.effect('beepHigh');
    }
  }, [msToGo, race, results]);

  const elapsed = race ? Math.max(0, now - race.goAtLocal) : 0;
  // After finishing, speed freezes at the finish time.
  const myMs = typing?.done ? (typing.times.at(-1) ?? elapsed) : elapsed;
  const myWpm = typing && myMs > 500 ? Math.round(typing.i / 5 / (myMs / 60000)) : 0;
  useEffect(() => {
    if (myWpm > peak) setPeak(myWpm);
  }, [myWpm, peak]);

  // Engine hum follows your speed while racing.
  useEffect(() => {
    if (racing && !results && settings.engineSound && typing && !typing.done) audio.engine(myWpm);
    else audio.engine(null);
  }, [racing, results, settings.engineSound, myWpm, typing]);
  useEffect(() => () => audio.engine(null), []);

  const { pressed } = useKeys({
    onDown: (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const printable = e.key.length === 1;
      if (printable || e.key === 'Backspace' || e.key === 'Tab') e.preventDefault();
      if (!typing || !race || results || watching || e.repeat || e.isComposing) return;
      const ms = Date.now() - race.goAtLocal;
      if (ms < 0) return; // keys before GO are ignored
      if (typing.done) return;
      if (e.key === 'Backspace') {
        if (typing.backspace()) audio.key('letter');
        rerender();
        return;
      }
      if (!printable) return;
      const r = typing.key(e.key, ms);
      if (r === 'blocked') audio.effect('buzz');
      else if (r === 'wrong') audio.effect('error');
      else if (r !== 'ignored') audio.key(e.key === ' ' ? 'space' : 'letter');
      if (r === 'nitro') {
        audio.effect('whoosh');
        setNitroUntil(performance.now() + 3000);
      }
      if (r === 'done') {
        audio.effect('horn');
        client.finish(ms, typing.typed, typing.errors);
      } else client.progress(typing.i, typing.typed, typing.errors, ms);
      rerender();
    },
  });
  void pressed;

  const players = (state.room?.players ?? []).filter((p) => !p.spectator);
  const tickBy = new Map((state.tick?.players ?? []).map((p) => [p.id, p]));
  const imgOf = useMemo(() => {
    const cache = new Map<string, CarArt>();
    return (p: PlayerInfo) => {
      const key = `${p.carId}|${p.paint}|${p.mk}|${p.isGhost}`;
      let url = cache.get(key);
      if (!url) {
        const look: CarLook = { ...DEFAULT_LOOK, paint: p.paint, version: p.mk };
        url = carArt(findCar(p.carId), look, { ghost: p.isGhost });
        cache.set(key, url);
      }
      return url;
    };
  }, []);

  const len = race?.text.length || 1;
  const progressOf = (p: PlayerInfo) => (p.id === me && typing ? typing.i / len : (tickBy.get(p.id)?.i ?? 0) / len);
  const showOthers = !prefs.focus && !(state.room?.settings.testMode && roomType !== 'solo');
  const trackCars: CarOnTrack[] = players
    .map((p, k) => ({ p, k }))
    .filter(({ p }) => showOthers || p.id === me)
    .map(({ p, k }) => ({
      id: p.id,
      name: p.name,
      art: imgOf(p),
      lane: laneFor(k),
      progress: progressOf(p),
      you: p.id === me,
      ghost: p.isGhost,
      gray: !p.connected,
      nitroUntil: p.id === me ? nitroUntil : undefined,
    }));
  const rows: PositionRow[] = players
    .map((p) => {
      const tk = tickBy.get(p.id);
      return {
        id: p.id,
        name: p.name,
        img: imgOf(p).thumb,
        wpm: p.id === me ? myWpm : (tk?.wpm ?? 0),
        progress: progressOf(p),
        place: tk?.place,
        you: p.id === me,
        ghost: p.isGhost,
        finished: tk?.finished || (p.id === me && typing?.done),
      };
    })
    .sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.progress - a.progress);
  const maxWpm = Math.max(myWpm, ...rows.map((r) => r.wpm));

  // Save my result once per round.
  useEffect(() => {
    if (!results || !race || !profile || !me || !typing) return;
    const key = `${race.goAtLocal}`;
    if (savedRound.current === key) return;
    savedRound.current = key;
    const mine = results.rows.find((r) => r.id === me);
    if (!mine) return;
    const myStanding = results.standings?.find((s) => s.id === me);
    audio.effect(mine.place === 1 ? 'fanfare' : 'complete');
    void saveRace({
      profile,
      roomType,
      textType: race.textType,
      length: race.length,
      players: results.rows.length,
      mine,
      carId: profile.equippedCarId ?? 'bimo',
      text: race.text,
      times: typing.times,
      championshipWon: results.final && myStanding?.rank === 1 && results.rows.length > 1,
    }).then((s) => {
      setSaved(s);
      if (s.gifts.length) setGifts(s.gifts);
    });
  }, [results, race, profile, me, typing, roomType]);

  // Skippable 3 s podium.
  useEffect(() => {
    if (!results) return;
    const id = window.setTimeout(() => setPodiumDone(true), settings.reduceMotion ? 0 : 3000);
    return () => window.clearTimeout(id);
  }, [results, settings.reduceMotion]);

  // Championship: 10 s until the next round (the host can skip).
  const [nextIn, setNextIn] = useState(10);
  useEffect(() => {
    if (!results || results.final || !results.standings || !canControl || !onNextRound) return;
    setNextIn(10);
    const id = window.setInterval(() => setNextIn((n) => n - 1), 1000);
    return () => window.clearInterval(id);
  }, [results, canControl, onNextRound]);
  useEffect(() => {
    if (nextIn <= 0 && onNextRound && results && !results.final) onNextRound();
  }, [nextIn, onNextRound, results]);

  if (!race || !typing) {
    return <p className="p-8 text-center text-muted">{t('race.waiting')}</p>;
  }

  const endsIn = state.tick?.endsAtLocal ? Math.max(0, state.tick.endsAtLocal - now) : null;
  const nameOf = (id: string) => (id === me ? t('race.you') : (players.find((p) => p.id === id)?.name ?? '?'));
  const playerOf = (id: string) => players.find((p) => p.id === id);

  return (
    <div className="flex h-full flex-col gap-3 p-3" onPaste={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>
      <KeyboardGate />
      {gifts.length > 0 && profile && (
        <GiftBox profileId={profile.id} items={gifts} reduceMotion={settings.reduceMotion} onClose={() => setGifts([])} />
      )}
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-border">
          <TrackCanvas trackId={race.trackId} cars={trackCars} reduceMotion={settings.reduceMotion} label={t('race.track')} />
          {!results && msToGo > -700 && <CountdownLights msLeft={msToGo} />}
          {endsIn !== null && !results && (
            <p className="absolute left-3 top-3 rounded-xl bg-black/70 px-3 py-1 font-bold text-white" role="timer">
              ⏱ {t('race.endsIn', { s: Math.ceil(endsIn / 1000) })}
            </p>
          )}
          {watching && !results && (
            <p className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-xl bg-black/75 px-4 py-2 font-semibold text-white" role="status">
              👀 {t('lan.watching')}
            </p>
          )}
          {results && !podiumDone && (
            <button type="button" className="absolute inset-0" onClick={() => setPodiumDone(true)} aria-label={t('race.skip')}>
              <Podium rows={results.rows.slice(0, 3)} nameOf={nameOf} imgOf={(id) => (playerOf(id) ? imgOf(playerOf(id)!).thumb : '')} reduceMotion={settings.reduceMotion} />
            </button>
          )}
        </div>
        {showOthers && (
          <aside className="hidden w-64 shrink-0 md:block">
            <h2 className="mb-2 font-bold">{t('race.positions')}</h2>
            <Positions rows={rows} />
          </aside>
        )}
      </div>

      {results && podiumDone ? (
        <Results
          results={results}
          me={me}
          nameOf={nameOf}
          imgOf={(id) => (playerOf(id) ? imgOf(playerOf(id)!).thumb : '')}
          saved={saved}
          canControl={canControl}
          nextIn={!results.final && results.standings && canControl ? nextIn : null}
          onRaceAgain={onRaceAgain}
          onNextRound={onNextRound}
          onLeave={onLeave}
          onSettings={onSettings}
          readyForNext={!canControl && !!meInfo?.ready}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-48 shrink-0">
            <Speedometer wpm={myWpm} acc={typing.accuracy} peak={peak} nitro={typing.nitro} max={maxWpm} />
          </div>
          <div className="min-w-72 flex-1">
            <RaceTextBox text={race.text} index={typing.i} wrong={typing.wrong} size={prefs.size} showFinger={prefs.finger && settings.raceFingerHint} />
            {typing.wrong.length > 0 && <p className="mt-1 text-sm font-semibold text-error">⌫ {t('race.fixFirst')}</p>}
            {typing.done && !results && <p className="mt-1 font-semibold">🏁 {t('race.finishedWait')}</p>}
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <Segmented label={t('race.textSize')} value={prefs.size} onChange={(size) => setPrefs({ ...prefs, size })} options={(['S', 'M', 'L', 'XL'] as const).map((v) => ({ value: v, label: v }))} />
            <Toggle label={t('race.showFinger')} checked={prefs.finger} onChange={(finger) => setPrefs({ ...prefs, finger })} />
            <Toggle label={t('race.focus')} checked={prefs.focus} onChange={(focus) => setPrefs({ ...prefs, focus })} />
          </div>
        </div>
      )}
    </div>
  );
}

function Podium({
  rows,
  nameOf,
  imgOf,
  reduceMotion,
}: {
  rows: ResultRow[];
  nameOf: (id: string) => string;
  imgOf: (id: string) => string;
  reduceMotion: boolean;
}) {
  const order = [rows[1], rows[0], rows[2]];
  const heights = ['h-20', 'h-28', 'h-14'];
  return (
    <div className="flex h-full items-end justify-center gap-4 bg-black/55 pb-8" data-testid="podium">
      {order.map((r, k) =>
        r && !r.dnf ? (
          <motion.div
            key={r.id}
            initial={reduceMotion ? false : { y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: k * 0.3 }}
            className="flex flex-col items-center"
          >
            <img src={imgOf(r.id)} alt="" className="h-12 w-28 object-contain" />
            <span className="mb-1 mt-6 font-bold text-white">{nameOf(r.id)}</span>
            <div className={`flex w-24 items-start justify-center rounded-t-xl bg-accent pt-2 text-2xl font-black text-on-accent ${heights[k]}`}>
              {r.place}
            </div>
          </motion.div>
        ) : null,
      )}
    </div>
  );
}

function Results({
  results,
  me,
  nameOf,
  imgOf,
  saved,
  canControl,
  nextIn,
  onRaceAgain,
  onNextRound,
  onLeave,
  onSettings,
  readyForNext,
}: {
  readyForNext?: boolean;
  results: NonNullable<ClientState['results']>;
  me?: string;
  nameOf: (id: string) => string;
  imgOf: (id: string) => string;
  saved: RaceSaved | null;
  canControl: boolean;
  nextIn: number | null;
  onRaceAgain: () => void;
  onNextRound?: () => void;
  onLeave: () => void;
  onSettings?: () => void;
}) {
  const { t } = useTranslation();
  const finished = results.rows.filter((r) => !r.dnf);
  const fastest = finished.reduce<ResultRow | undefined>((m, r) => (!m || r.wpm > m.wpm ? r : m), undefined);
  const accurate = finished.reduce<ResultRow | undefined>((m, r) => (!m || r.acc > m.acc ? r : m), undefined);
  const badges = (r: ResultRow) =>
    [
      r.id === fastest?.id && results.rows.length > 1 ? `🏁 ${t('race.fastest')}` : '',
      r.id === accurate?.id && results.rows.length > 1 ? `🎯 ${t('race.mostAccurate')}` : '',
      !r.dnf && r.mistakes === 0 ? `✨ ${t('race.zeroMistakes')}` : '',
      r.id === me && saved?.personalBest ? `⬆️ ${t('race.personalBest')}` : '',
    ].filter(Boolean);
  const championship = results.standings && results.standings.length > 0;
  return (
    <Card className="max-h-[50vh] overflow-auto" >
      <div data-testid="race-results">
        <h2 className="mb-2 text-xl font-bold">
          {championship ? t('race.roundResults', { n: results.round }) : t('race.results')}
          {saved && saved.xp > 0 && <span className="ml-3 text-base text-accent">{t('result.xp', { xp: saved.xp })}</span>}
        </h2>
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th>{t('race.place')}</th>
              <th>{t('race.player')}</th>
              <th>{t('result.wpm')}</th>
              <th>{t('result.accuracy')}</th>
              <th>{t('result.time')}</th>
              <th>{t('race.mistakes')}</th>
            </tr>
          </thead>
          <tbody>
            {results.rows.map((r) => (
              <tr key={r.id} className={`border-t border-border ${r.id === me ? 'bg-accent/15 font-bold' : ''}`}>
                <td className="py-1">{r.dnf ? t('race.dnf') : r.place}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <img src={imgOf(r.id)} alt="" className="h-5 w-12 object-contain" />
                    {nameOf(r.id)}
                    <span className="text-xs font-normal">{badges(r).join(' · ')}</span>
                  </span>
                </td>
                <td className="font-mono">{r.wpm}</td>
                <td className="font-mono">{r.acc}%</td>
                <td className="font-mono">{r.dnf ? '—' : formatTime(r.timeMs)}</td>
                <td className="font-mono">{r.mistakes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {championship && (
          <div className="mt-4">
            <h3 className="mb-1 font-bold">{results.final ? `👑 ${t('race.champion', { name: nameOf(results.standings![0]!.id) })}` : t('race.standings')}</h3>
            <ol className="text-sm">
              {results.standings!.map((s) => (
                <li key={s.id} className={s.id === me ? 'font-bold' : ''}>
                  {s.rank}. {nameOf(s.id)} — {t('race.points', { n: s.points })}{' '}
                  {s.prevRank === undefined ? '' : s.prevRank > s.rank ? '↑' : s.prevRank < s.rank ? '↓' : '='}
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          {canControl && !results.final && onNextRound ? (
            <Button variant="primary" autoFocus onClick={onNextRound}>
              {t('race.nextRound')} {nextIn !== null ? `(${Math.max(0, nextIn)})` : ''}
            </Button>
          ) : (
            <Button variant="primary" autoFocus disabled={readyForNext} onClick={onRaceAgain} data-testid="race-again">
              {readyForNext ? `✓ ${t('lan.waitingHost')}` : `↻ ${canControl ? t('race.raceAgain') : t('race.readyNext')}`}
            </Button>
          )}
          {onSettings && <Button onClick={onSettings}>{t('race.changeSettings')}</Button>}
          <Button onClick={onLeave}>{canControl && onSettings ? t('race.close') : t('race.leave')}</Button>
        </div>
      </div>
    </Card>
  );
}
