// Solo races (SPEC §8.1, §8.7): the RoomHost, your client, bots and ghost all run in memory.
import { BOT_NAMES, botSchedule, ScheduledRacer } from '../../engine/race/bots';
import { createRng } from '../../engine/curriculum/rng';
import { LocalNetwork, RaceClient, type HelloInfo } from '../../engine/race/RaceClient';
import type { RoomSettings } from '../../engine/race/protocol';
import { RoomHost } from '../../engine/race/RoomHost';
import { CARS, FREE_CARS, PAINTS } from '../../content/cars';
import type { GhostRow } from '../../db/db';
import { makeRaceText } from './raceText';

export { APP_VERSION } from '../../config/version';
import { APP_VERSION } from '../../config/version';

export interface SoloRace {
  host: RoomHost;
  me: RaceClient;
  start: () => void;
  dispose: () => void;
}

export function createSoloRace(o: {
  settings: RoomSettings;
  me: Omit<HelloInfo, 'appVersion'>;
  botWpms: number[];
  lang: 'en' | 'bn';
  ghost?: GhostRow;
  ghostName: string;
}): SoloRace {
  const net = new LocalNetwork();
  const host = new RoomHost(net.hostTransport, {
    settings: o.settings,
    solo: true,
    makeText: (s) => (o.ghost ? o.ghost.text : makeRaceText(s)),
  });
  net.attach(host);
  const me = new RaceClient(net.connect(), { ...o.me, appVersion: APP_VERSION });
  const rng = createRng();
  const names = rng.shuffle([...BOT_NAMES[o.lang]]);
  const others: RaceClient[] = [];
  const drivers: ScheduledRacer[] = [];

  const addRacer = (hello: HelloInfo, schedule: (text: string) => { times: number[]; errors: number }) => {
    const c = new RaceClient(net.connect(), hello);
    let lastGo = 0;
    let driver: ScheduledRacer | null = null;
    c.subscribe((s) => {
      if (s.race && s.race.goAtLocal !== lastGo) {
        lastGo = s.race.goAtLocal;
        driver?.stop();
        const { times, errors } = schedule(s.race.text);
        driver = new ScheduledRacer(c, times, errors);
        drivers.push(driver);
        driver.start(s.race.goAtLocal);
      }
    });
    others.push(c);
  };

  o.botWpms.forEach((wpm, k) => {
    const car = rng.pick(CARS.filter((c) => FREE_CARS.includes(c.id) || c.level <= 20));
    addRacer(
      {
        clientId: `bot${k}`,
        name: names[k % names.length]!,
        carId: car.id,
        paint: rng.pick(PAINTS),
        mk: rng.int(1, 3),
        device: 'desktop',
        appVersion: APP_VERSION,
        bot: true,
      },
      (text) => botSchedule(text, wpm, rng),
    );
  });

  if (o.ghost) {
    const g = o.ghost;
    addRacer(
      {
        clientId: 'ghost',
        name: o.ghostName,
        carId: o.me.carId,
        paint: o.me.paint,
        mk: o.me.mk,
        device: 'desktop',
        appVersion: APP_VERSION,
        ghost: true,
      },
      () => ({ times: g.keystrokeTimes, errors: 0 }),
    );
  }

  const expected = 1 + o.botWpms.length + (o.ghost ? 1 : 0);
  const start = () => {
    me.ready(true);
    let tries = 0;
    const tryStart = () => {
      if (host.room.players.length >= expected && host.canStart() && host.room.players.find((p) => p.id === me.state.playerId)?.ready) {
        host.start();
      } else if (tries++ < 100) setTimeout(tryStart, 30);
    };
    setTimeout(tryStart, 30);
  };

  return {
    host,
    me,
    start,
    dispose: () => {
      drivers.forEach((d) => d.stop());
      host.dispose();
      me.dispose();
      others.forEach((c) => c.dispose());
    },
  };
}
