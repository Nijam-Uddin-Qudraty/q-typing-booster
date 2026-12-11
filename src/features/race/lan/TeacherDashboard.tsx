// Teacher mode (SPEC §8.8): the teacher watches a live table and the track, and saves a CSV.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_LOOK, carArt, findCar, type CarArt } from '../../../content/cars';
import type { CarLook } from '../../../db/db';
import type { LocalAddr, LanHost } from '../../../engine/net/LanHost';
import type { ClientState, RaceClient } from '../../../engine/race/RaceClient';
import type { PlayerInfo } from '../../../engine/race/protocol';
import { saveTextFile } from '../../../engine/platform/files';
import type { HotspotInfo } from '../../../engine/platform/hotspot';
import { useSettings } from '../../../stores/app';
import { Button, Card, Page, ProgressBar } from '../../../ui/kit';
import { laneFor } from '../tracks';
import { TrackCanvas, type CarOnTrack } from '../TrackCanvas';
import { resultsCsv, formatTime, type CsvRow } from './csv';
import { JoinInfo, PlayerList, RoomSettingsForm } from './parts';

export function TeacherDashboard({
  lan,
  client,
  state,
  addresses,
  wifi,
  onClose,
}: {
  lan: LanHost;
  client: RaceClient;
  state: ClientState;
  addresses: LocalAddr[];
  wifi?: HotspotInfo | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const room = state.room!;
  const [history, setHistory] = useState<CsvRow[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const raceNo = useRef(0);
  const lastResults = useRef<unknown>(null);
  void client;

  const students = room.players.filter((p) => !p.isBot && !p.isGhost && !(p.isHost && !room.settings.hostRaces));
  const racing = room.state === 'countdown' || room.state === 'racing';
  const racers = students.filter((p) => !p.spectator);
  const tickBy = new Map((state.tick?.players ?? []).map((p) => [p.id, p]));
  const len = state.race?.text.length || 1;

  // Keep every round's results for the CSV.
  useEffect(() => {
    const r = state.results;
    if (!r || r === lastResults.current) return;
    lastResults.current = r;
    raceNo.current += 1;
    const date = new Date().toISOString().slice(0, 10);
    const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
    setHistory((h) => [
      ...h,
      ...r.rows.map((row) => ({
        date,
        round: raceNo.current,
        name: nameOf(row.id),
        place: row.dnf ? null : row.place,
        wpm: row.wpm,
        acc: row.acc,
        timeMs: row.dnf ? null : row.timeMs,
        mistakes: row.mistakes,
      })),
    ]);
  }, [state.results, room.players]);

  const imgOf = useMemo(() => {
    const cache = new Map<string, CarArt>();
    return (p: PlayerInfo) => {
      const key = `${p.carId}|${p.paint}|${p.mk}`;
      let url = cache.get(key);
      if (!url) {
        const look: CarLook = { ...DEFAULT_LOOK, paint: p.paint, version: p.mk };
        url = carArt(findCar(p.carId), look);
        cache.set(key, url);
      }
      return url;
    };
  }, []);

  const cars: CarOnTrack[] = racers.map((p, k) => ({
    id: p.id,
    name: p.name,
    art: imgOf(p),
    lane: laneFor(k),
    progress: (tickBy.get(p.id)?.i ?? 0) / len,
    gray: !p.connected,
  }));

  const statusOf = (p: PlayerInfo): string => {
    const tk = tickBy.get(p.id);
    if (!p.connected) return `⚠ ${t('lan.disconnected')}`;
    if (p.kbd === false) return `⚠ ${t('lan.status.keyboard')}`;
    if (racing && !p.spectator) return tk?.finished ? `🏁 ${t('lan.status.finished', { place: tk.place ?? '' })}` : `⌨ ${t('lan.status.typing')}`;
    if (room.state === 'results' && state.results) {
      const row = state.results.rows.find((r) => r.id === p.id);
      if (row) return row.dnf ? `✕ ${t('lan.status.dnf')}` : `🏁 #${row.place}`;
    }
    return p.ready ? `✓ ${t('lan.ready')}` : `⏳ ${t('lan.notReady')}`;
  };

  const save = async () => {
    const csv = resultsCsv(history, {
      date: t('lan.csv.date'),
      round: t('lan.csv.round'),
      name: t('lan.csv.name'),
      place: t('lan.csv.place'),
      wpm: t('lan.csv.wpm'),
      acc: t('lan.csv.acc'),
      time: t('lan.csv.time'),
      mistakes: t('lan.csv.mistakes'),
      dnf: t('lan.csv.dnf'),
    });
    const ok = await saveTextFile(`race-results-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'csv').catch(() => false);
    setSavedMsg(ok ? t('lan.dash.saved') : '');
  };

  const canStart = lan.host.canStart();
  return (
    <Page title={`🧑‍🏫 ${room.settings.roomName}`} wide right={<Button onClick={onClose}>{t('lan.closeRoom')}</Button>}>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-72 overflow-hidden rounded-2xl border border-border">
            <TrackCanvas trackId={state.race?.trackId ?? room.settings.trackId} cars={cars} reduceMotion={settings.reduceMotion} label={t('race.track')} />
          </div>
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {racing ? (
                <Button variant="danger" onClick={() => lan.host.end()}>
                  ⏹ {t('lan.end')}
                </Button>
              ) : (
                <Button variant="primary" disabled={!canStart} onClick={() => lan.host.start()} data-testid="lan-start">
                  🏁 {t('lan.start')}
                </Button>
              )}
              <Button disabled={!history.length} onClick={() => void save()} data-testid="save-csv">
                💾 {t('lan.dash.save')}
              </Button>
              <span className="text-sm text-muted">
                {t('lan.dash.races', { n: raceNo.current })} {savedMsg && `· ✓ ${savedMsg}`}
              </span>
            </div>
            {!canStart && !racing && <p className="text-sm text-muted">{t('lan.needTwo')}</p>}
            <h2 className="text-lg font-bold">{t('lan.dash.students', { n: students.length })}</h2>
            {students.length === 0 ? (
              <p className="text-muted">{t('lan.dash.noStudents')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm" data-testid="teacher-table">
                  <thead>
                    <tr className="text-muted">
                      <th className="py-1">{t('lan.dash.name')}</th>
                      <th>{t('lan.dash.progress')}</th>
                      <th>{t('lan.dash.wpm')}</th>
                      <th>{t('lan.dash.acc')}</th>
                      <th>{t('lan.dash.status')}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((p) => {
                      const tk = tickBy.get(p.id);
                      const done = racing && !p.spectator ? (tk?.i ?? 0) / len : null;
                      return (
                        <tr key={p.id} className="border-t border-border">
                          <td className="py-1 font-semibold">{p.name}</td>
                          <td className="w-40 pr-2">{done === null ? '—' : <ProgressBar value={done} />}</td>
                          <td>{tk ? tk.wpm : '—'}</td>
                          <td>{tk ? `${tk.acc}%` : '—'}</td>
                          <td>{statusOf(p)}</td>
                          <td>
                            <Button variant="ghost" className="min-h-8 px-2 py-0" aria-label={t('lan.kick', { name: p.name })} onClick={() => lan.host.kick(p.id)}>
                              ✕
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {history.length > 0 && (
            <Card>
              <h2 className="mb-2 text-lg font-bold">{t('lan.dash.lastResults')}</h2>
              <ol className="text-sm">
                {history
                  .filter((r) => r.round === raceNo.current)
                  .map((r) => (
                    <li key={r.name}>
                      {r.place ?? t('lan.csv.dnf')}. {r.name} — {r.wpm} {t('lan.dash.wpm')} · {r.acc}% · {formatTime(r.timeMs)}
                    </li>
                  ))}
              </ol>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <JoinInfo addresses={addresses} port={lan.port} wifi={wifi} />
          <Card>
            <RoomSettingsForm settings={room.settings} onChange={(c) => lan.host.updateSettings(c)} disabled={racing} />
          </Card>
          <Card>
            <PlayerList room={room} meId={state.playerId} />
          </Card>
        </div>
      </div>
    </Page>
  );
}
