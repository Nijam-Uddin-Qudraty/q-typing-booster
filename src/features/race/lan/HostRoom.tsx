// Race → Host (SPEC §11.1, §8.8). Opens a LAN room from the app; the website cannot host.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { DEFAULT_LOOK, findCar } from '../../../content/cars';
import { APP_VERSION } from '../../../config/version';
import { LanHost, localAddresses, type RoomInfo } from '../../../engine/net/LanHost';
import { deviceClientId } from '../../../engine/net/discovery';
import { openSystemSettings, isWindows } from '../../../engine/platform/files';
import { canHost } from '../../../engine/platform';
import { canCreateHotspot, keepHostAlive, multicastLock, startHotspot, stopHotspot, type HotspotInfo } from '../../../engine/platform/hotspot';
import { RaceClient } from '../../../engine/race/RaceClient';
import type { RoomSettings, RoomState } from '../../../engine/race/protocol';
import { levelFromXp } from '../../../engine/progress/levels';
import { useProfile } from '../../../stores/app';
import { Button, Card, Page, Segmented, Toggle } from '../../../ui/kit';
import { makeRaceText } from '../raceText';
import { RaceSession, useClientState } from '../RaceSession';
import { JoinInfo, PlayerList, RoomSettingsForm, useWakeLock } from './parts';
import { TeacherDashboard } from './TeacherDashboard';

const GUIDE_KEY = 'qtb.hostGuideSeen';

type Stage = 'guide' | 'setup' | 'starting' | 'nonet' | 'room';

export default function HostRoom() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const [stage, setStage] = useState<Stage>(() => (localStorage.getItem(GUIDE_KEY) ? 'setup' : 'guide'));
  const [card, setCard] = useState(0);
  const [roomName, setRoomName] = useState('');
  const [teacher, setTeacher] = useState(false);
  const [hostRaces, setHostRaces] = useState(false);
  const [error, setError] = useState('');
  const [room, setRoom] = useState<{ lan: LanHost; me: RaceClient } | null>(null);
  const [wifi, setWifi] = useState<HotspotInfo | null>(null);
  const [hotspotBusy, setHotspotBusy] = useState(false);
  const roomRef = useRef(room);
  roomRef.current = room;
  const wifiRef = useRef(wifi);
  wifiRef.current = wifi;

  // Leaving the page closes the room (and the hotspot, if the app made one).
  useEffect(
    () => () => {
      void roomRef.current?.lan.close();
      void multicastLock(false);
      void keepHostAlive(false);
      if (wifiRef.current) void stopHotspot();
    },
    [],
  );

  if (!profile) return null;
  if (!canHost()) {
    return (
      <Page title={t('lan.hostTitle')} back="/race">
        <Card>{t('lan.noHostOnWeb')}</Card>
      </Page>
    );
  }

  const name = roomName.trim() || t('lan.defaultRoomName', { name: profile.name });

  const openRoom = async (tries = 1) => {
    setError('');
    setStage('starting');
    let addrs = await localAddresses().catch(() => []);
    // A new hotspot can take a moment to get its address.
    for (let k = 1; !addrs.length && k < tries; k++) {
      await new Promise((r) => setTimeout(r, 1000));
      addrs = await localAddresses().catch(() => []);
    }
    if (!addrs.length) {
      setStage('nonet');
      return;
    }
    void multicastLock(true);
    const settings: RoomSettings = {
      roomName: name.slice(0, 40),
      maxPlayers: teacher ? 40 : 8,
      textType: 'words',
      length: 'short',
      trackId: 'neon',
      rounds: 0,
      teacher: teacher || undefined,
      hostRaces: teacher && hostRaces ? true : undefined,
    };
    const lan = new LanHost({ settings, makeText: makeRaceText });
    const car = findCar(profile.equippedCarId ?? 'bimo');
    const look = profile.carPaint ?? DEFAULT_LOOK;
    // The host's own player connects first, so the room knows who the host is.
    const me = new RaceClient(lan.connectLocal(), {
      clientId: deviceClientId(),
      name: profile.name.slice(0, 16),
      carId: car.id,
      paint: look.paint,
      mk: look.version,
      device: 'desktop',
      appVersion: APP_VERSION,
    });
    if (!teacher || hostRaces) me.ready(true);
    try {
      await lan.start(infoOf(settings, profile.name, 1, 'lobby'));
    } catch (e) {
      await lan.close();
      setError(String(e).includes('PORT_BUSY') ? t('lan.portBusy') : t('lan.startFailed'));
      setStage('setup');
      return;
    }
    setRoom({ lan, me });
    void keepHostAlive(true, { title: t('app.name'), text: t('lan.hostingNotice'), channel: t('lan.hostingChannel') });
    setStage('room');
  };

  if (stage === 'guide') {
    const cards = [
      { icon: '📶', text: t('lan.guide.c1') },
      { icon: '🛡️', text: t('lan.guide.c2') },
      { icon: '⌨️', text: t('lan.guide.c3') },
    ];
    const c = cards[card]!;
    return (
      <Page title={t('lan.guide.title')} back="/race">
        <Card className="space-y-4 text-center" data-testid="host-guide">
          <p className="text-6xl" aria-hidden>
            {c.icon}
          </p>
          <p className="text-xl font-semibold">
            {card + 1}. {c.text}
          </p>
          <p className="text-sm text-muted">
            {card + 1} / {cards.length}
          </p>
          <Button
            variant="primary"
            autoFocus
            onClick={() => {
              if (card < cards.length - 1) setCard(card + 1);
              else {
                localStorage.setItem(GUIDE_KEY, '1');
                setStage('setup');
              }
            }}
          >
            {card < cards.length - 1 ? t('common.next') : t('lan.guide.done')}
          </Button>
        </Card>
      </Page>
    );
  }

  const createHotspot = async () => {
    setHotspotBusy(true);
    setError('');
    try {
      const info = await startHotspot();
      setWifi(info);
      await openRoom(8);
    } catch (e) {
      setError(String(e).includes('PERMISSION') ? t('lan.hotspot.permission') : t('lan.hotspot.failed'));
    } finally {
      setHotspotBusy(false);
    }
  };

  if (stage === 'nonet') {
    return (
      <Page title={t('lan.noNet.title')} back="/race">
        <Card className="space-y-4" data-testid="no-network">
          <p className="text-lg">📵 {t('lan.noNet.text')}</p>
          {canCreateHotspot() ? (
            <p className="text-sm text-muted">{t('lan.hotspot.explain')}</p>
          ) : isWindows() ? (
            <p>{t('lan.noNet.windows')}</p>
          ) : (
            <p>{t('lan.noNet.guide')}</p>
          )}
          {error && (
            <p className="rounded-xl border border-error bg-error/15 p-3" role="alert">
              ✕ {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {canCreateHotspot() && (
              <Button variant="primary" disabled={hotspotBusy} onClick={() => void createHotspot()}>
                📶 {t('lan.hotspot.create')}
              </Button>
            )}
            {isWindows() && <Button onClick={() => void openSystemSettings('hotspot')}>{t('lan.noNet.openHotspot')}</Button>}
            {!canCreateHotspot() && (
              <Button variant="primary" onClick={() => void openRoom()}>
                {t('lan.noNet.turnedOn')}
              </Button>
            )}
            <Button onClick={() => navigate('/race/help')}>{t('lan.showMeHow')}</Button>
            <Button variant="ghost" onClick={() => setStage('setup')}>
              {t('common.cancel')}
            </Button>
          </div>
        </Card>
      </Page>
    );
  }

  if (stage === 'room' && room) {
    return (
      <HostedRoom
        lan={room.lan}
        me={room.me}
        hostName={profile.name}
        wifi={wifi}
        level={levelFromXp(profile.xp).level}
        onClose={() => {
          void room.lan.close();
          void multicastLock(false);
          void keepHostAlive(false);
          if (wifi) void stopHotspot();
          setRoom(null);
          setWifi(null);
          navigate('/race');
        }}
      />
    );
  }

  return (
    <Page title={t('lan.hostTitle')} back="/race">
      <Card className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-semibold">{t('lan.roomName')}</span>
          <input
            className="w-full rounded-xl border border-border bg-surface2 px-3 py-2"
            maxLength={40}
            value={roomName}
            placeholder={t('lan.defaultRoomName', { name: profile.name })}
            onChange={(e) => setRoomName(e.target.value)}
          />
        </label>
        <div>
          <p className="mb-1 font-semibold">{t('lan.roomType')}</p>
          <Segmented
            label={t('lan.roomType')}
            value={teacher ? 'teacher' : 'normal'}
            onChange={(v) => setTeacher(v === 'teacher')}
            options={[
              { value: 'normal', label: `🏁 ${t('lan.type.normal')}` },
              { value: 'teacher', label: `🧑‍🏫 ${t('lan.type.teacher')}` },
            ]}
          />
          {teacher && <p className="mt-1 text-sm text-muted">{t('lan.teacherHelp')}</p>}
        </div>
        {teacher && <Toggle checked={hostRaces} onChange={setHostRaces} label={t('lan.raceToo')} />}
        {error && (
          <p className="rounded-xl border border-error bg-error/15 p-3" role="alert">
            ✕ {error}
          </p>
        )}
        <Button variant="primary" className="px-8 text-lg" disabled={stage === 'starting'} onClick={() => void openRoom()} data-testid="open-room">
          {stage === 'starting' ? t('lan.opening') : `📡 ${t('lan.openRoom')}`}
        </Button>
      </Card>
    </Page>
  );
}

function infoOf(s: RoomSettings, hostName: string, players: number, state: RoomState['state']): RoomInfo {
  return { roomName: s.roomName, hostName: hostName.slice(0, 20), players, maxPlayers: s.maxPlayers, state, appVersion: APP_VERSION };
}

/** The open room: lobby, the host's race, or the teacher dashboard. */
function HostedRoom({
  lan,
  me,
  hostName,
  wifi,
  level,
  onClose,
}: {
  lan: LanHost;
  me: RaceClient;
  hostName: string;
  wifi: HotspotInfo | null;
  level: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const state = useClientState(me);
  const [showLobby, setShowLobby] = useState(true);
  const room = state.room;
  useWakeLock(true);

  // /api/info, mDNS and the beacon show the player count and state.
  useEffect(() => {
    if (!room) return;
    const people = room.players.filter((p) => !p.isBot && !p.isGhost).length;
    lan.updateInfo(infoOf(room.settings, hostName, people, room.state));
  }, [room, lan, hostName]);

  // A new countdown leaves the lobby.
  const raceKey = state.race ? `${state.race.round}|${state.race.goAtLocal}` : '';
  useEffect(() => {
    if (raceKey) setShowLobby(false);
  }, [raceKey]);

  const addresses = useMemo(() => lan.addresses, [lan]);
  if (!room) return <p className="p-8 text-center text-muted">{t('common.loading')}</p>;

  if (room.settings.teacher && !room.settings.hostRaces) {
    return <TeacherDashboard lan={lan} client={me} state={state} addresses={addresses} wifi={wifi} onClose={onClose} />;
  }

  if (!showLobby && state.race) {
    return (
      <div className="h-dvh">
        <RaceSession
          client={me}
          roomType={room.settings.teacher ? 'teacher' : 'lan'}
          level={level}
          canControl
          onRaceAgain={() => {
            me.ready(true);
            setShowLobby(true);
          }}
          onSettings={() => {
            me.ready(true);
            setShowLobby(true);
          }}
          onLeave={onClose}
        />
      </div>
    );
  }

  const canStart = lan.host.canStart();
  return (
    <Page title={room.settings.roomName} wide right={<Button onClick={onClose}>{t('lan.closeRoom')}</Button>}>
      <p className="mb-4 rounded-xl border border-accent/50 bg-accent/10 px-4 py-2" role="status">
        💡 {t('lan.keepOpen')}
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        <JoinInfo addresses={addresses} port={lan.port} wifi={wifi} />
        <Card className="space-y-4 lg:col-span-2">
          <PlayerList room={room} meId={state.playerId} onKick={(p) => lan.host.kick(p.id)} />
          <RoomSettingsForm settings={room.settings} onChange={(c) => lan.host.updateSettings(c)} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" className="px-8 text-lg" disabled={!canStart} onClick={() => lan.host.start()} data-testid="lan-start">
              🏁 {t('lan.start')}
            </Button>
            {!canStart && <span className="text-sm text-muted">{t('lan.needTwo')}</span>}
          </div>
        </Card>
      </div>
    </Page>
  );
}
