import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BADGES } from '../../content/rewards';
import {
  CARS,
  carDataUrl,
  carUnlocked,
  DEFAULT_LOOK,
  findCar,
  FINISHES,
  PAINTS,
  UNDERGLOW_LEVEL,
  UNDERGLOWS,
  versionLevel,
  type CarDef,
} from '../../content/cars';
import type { CarLook } from '../../db/db';
import { updateProfile } from '../../db/profiles';
import { useUnlocks } from '../../db/unlocks';
import { devLevel } from '../../config/dev';
import { levelFromXp } from '../../engine/progress/levels';
import { useProfile, useSettings } from '../../stores/app';
import { Card, Page, Segmented } from '../../ui/kit';

type Tab = 'cars' | 'paint' | 'version' | 'decals';

/** Garage (SPEC §9): cars, paint and finish, Mk version, decals and underglow. */
export default function Garage() {
  const { t } = useTranslation();
  const profile = useProfile();
  const settings = useSettings();
  const unlocks = useUnlocks(profile?.id);
  const [tab, setTab] = useState<Tab>('cars');
  if (!profile) return null;
  const level = devLevel(levelFromXp(profile.xp).level);
  const car = findCar(profile.equippedCarId ?? 'bimo');
  const look: CarLook = { ...DEFAULT_LOOK, ...profile.carPaint };
  const setLook = (changes: Partial<CarLook>) => void updateProfile(profile.id, { carPaint: { ...look, ...changes } });
  const chooseCar = (c: CarDef) => {
    const maxMk = [3, 2, 1].find((mk) => level >= versionLevel(c, mk) || (c.free && mk === 1)) ?? 1;
    void updateProfile(profile.id, { equippedCarId: c.id, carPaint: { ...look, version: Math.min(look.version, maxMk) } });
  };
  const badges = BADGES.filter((b) => unlocks?.some((u) => u.itemId === `badge:${b.id}`));
  const locked = (lvl: number) => t('garage.unlocksAt', { n: lvl });

  return (
    <Page title={t('home.garage')} back="/home" wide>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card className="flex flex-col items-center gap-2">
          <div className="flex h-64 w-full items-center justify-center overflow-hidden rounded-2xl bg-surface2">
            <img
              src={carDataUrl(car, look)}
              alt={car.name}
              className="w-[22rem] max-w-full"
              style={settings.reduceMotion ? undefined : { animation: 'garage-idle 2.4s ease-in-out infinite' }}
              data-testid="garage-preview"
            />
          </div>
          <h2 className="text-2xl font-bold">{car.name}</h2>
          <p className="text-muted">
            {t(`garage.classes.${car.cls}`)} · Mk {['I', 'II', 'III'][look.version - 1]}
          </p>
          <p className="text-sm text-muted">{t('profiles.level', { level })}</p>
        </Card>
        <Card>
          <Segmented
            label={t('home.garage')}
            value={tab}
            onChange={setTab}
            options={(['cars', 'paint', 'version', 'decals'] as const).map((v) => ({ value: v, label: t(`garage.tabs.${v}`) }))}
          />
          <div className="mt-4">
            {tab === 'cars' && (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="car-list">
                {CARS.map((c) => {
                  const open = carUnlocked(c, level);
                  const on = c.id === car.id;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        disabled={!open}
                        onClick={() => chooseCar(c)}
                        aria-pressed={on}
                        className={`flex w-full flex-col items-center rounded-xl border p-2 text-sm disabled:opacity-50 ${on ? 'border-accent bg-accent/15' : 'border-border'}`}
                      >
                        <img src={carDataUrl(c, { ...look, version: 1 })} alt="" className="h-10 w-20" />
                        <span className="font-semibold">
                          {on ? '✓ ' : ''}
                          {c.name}
                        </span>
                        <span className="text-xs text-muted">{open ? t(`garage.classes.${c.cls}`) : `🔒 ${locked(c.level)}`}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {tab === 'paint' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('garage.tabs.paint')}>
                  {PAINTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={look.paint === p}
                      aria-label={p}
                      onClick={() => setLook({ paint: p })}
                      className={`flex h-11 w-11 items-center justify-center rounded-full border-4 text-lg font-bold ${look.paint === p ? 'border-accent' : 'border-border'}`}
                      style={{ background: p, color: p === '#f5f5f5' || p === '#fdd835' ? '#111' : '#fff' }}
                    >
                      {look.paint === p ? '✓' : ''}
                    </button>
                  ))}
                </div>
                <div>
                  <p className="mb-2 font-semibold">{t('garage.finish')}</p>
                  <div className="flex flex-wrap gap-2">
                    {FINISHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        disabled={level < f.level}
                        onClick={() => setLook({ finish: f.id })}
                        className={`rounded-xl border px-3 py-2 text-sm disabled:opacity-50 ${look.finish === f.id ? 'border-accent bg-accent/15' : 'border-border'}`}
                      >
                        {look.finish === f.id ? '✓ ' : ''}
                        {t(`garage.finishes.${f.id}`)}
                        {level < f.level ? ` 🔒 ${locked(f.level)}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {tab === 'version' && (
              <div className="grid gap-2 sm:grid-cols-3">
                {[1, 2, 3].map((mk) => {
                  const lvl = versionLevel(car, mk);
                  const open = mk === 1 || level >= lvl;
                  return (
                    <button
                      key={mk}
                      type="button"
                      disabled={!open}
                      onClick={() => setLook({ version: mk })}
                      className={`flex flex-col items-center rounded-xl border p-2 disabled:opacity-50 ${look.version === mk ? 'border-accent bg-accent/15' : 'border-border'}`}
                    >
                      <img src={carDataUrl(car, { ...look, version: mk })} alt="" className="h-12 w-24" />
                      <span className="font-semibold">
                        {look.version === mk ? '✓ ' : ''}Mk {['I', 'II', 'III'][mk - 1]}
                      </span>
                      <span className="text-xs text-muted">{open ? t(`garage.mk${mk}`) : `🔒 ${locked(lvl)}`}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {tab === 'decals' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setLook({ decal: '' })}
                    className={`rounded-xl border px-3 py-2 text-sm ${!look.decal ? 'border-accent bg-accent/15' : 'border-border'}`}
                  >
                    {t('garage.noDecal')}
                  </button>
                  {BADGES.map((b) => {
                    const open = badges.includes(b);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!open}
                        title={t(`badges.${b.id}.how`)}
                        onClick={() => setLook({ decal: b.id })}
                        className={`rounded-xl border px-3 py-2 text-sm disabled:opacity-40 ${look.decal === b.id ? 'border-accent bg-accent/15' : 'border-border'}`}
                      >
                        {open ? b.icon : '🔒'} {t(`badges.${b.id}.name`)}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <p className="mb-2 font-semibold">
                    {t('garage.underglow')} {level < UNDERGLOW_LEVEL ? `🔒 ${locked(UNDERGLOW_LEVEL)}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={level < UNDERGLOW_LEVEL}
                      onClick={() => setLook({ underglow: '' })}
                      className={`rounded-xl border px-3 py-2 text-sm disabled:opacity-50 ${!look.underglow ? 'border-accent bg-accent/15' : 'border-border'}`}
                    >
                      {t('race.off')}
                    </button>
                    {UNDERGLOWS.map((u) => (
                      <button
                        key={u}
                        type="button"
                        disabled={level < UNDERGLOW_LEVEL}
                        aria-label={u}
                        onClick={() => setLook({ underglow: u })}
                        className={`h-11 w-11 rounded-full border-4 disabled:opacity-40 ${look.underglow === u ? 'border-accent' : 'border-border'}`}
                        style={{ background: u, boxShadow: `0 0 12px ${u}` }}
                      >
                        {look.underglow === u ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </Page>
  );
}
