import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Settings as S } from '../../db/db';
import { restoreProfile, updateSettings } from '../../db/profiles';
import { audio } from '../../engine/audio/AudioEngine';
import { useProfile } from '../../stores/app';
import { Avatar } from '../../ui/Avatar';
import { Button, Card, Page, Segmented, Toggle } from '../../ui/kit';
import { RECENTLY_DELETED_DAYS } from '../../config/game';

const VERSION = '0.1.0';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const profile = useProfile();
  const deleted = useLiveQuery(async () => {
    const cutoff = Date.now() - RECENTLY_DELETED_DAYS * 864e5;
    return (await db.profiles.toArray()).filter((p) => p.deletedAt && p.deletedAt > cutoff);
  }, []);
  if (!profile) return null;
  const s = profile.settings;
  const set = (changes: Partial<S>) => void updateSettings(profile.id, changes);
  const setVolume = (key: keyof S['volume'], value: number) => set({ volume: { ...s.volume, [key]: value } });

  return (
    <Page title={t('settings.title')} back="/home">
      <div className="space-y-6">
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('settings.language')}</h2>
          <Segmented
            label={t('settings.language')}
            value={s.language}
            onChange={(language) => set({ language })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'bn', label: 'বাংলা' },
            ]}
          />
        </Card>

        <Card className="space-y-4">
          <h2 className="text-lg font-bold">{t('settings.look')}</h2>
          <div>
            <p className="mb-2">{t('settings.theme')}</p>
            <Segmented
              label={t('settings.theme')}
              value={s.theme}
              onChange={(theme) => set({ theme })}
              options={(['system', 'dark', 'light'] as const).map((v) => ({ value: v, label: t(`settings.themes.${v}`) }))}
            />
          </div>
          <label className="block">
            <span className="mb-1 flex justify-between">
              {t('settings.textSize')} <span className="font-mono">{s.textScale}%</span>
            </span>
            <input
              type="range"
              min={100}
              max={200}
              step={10}
              value={s.textScale}
              onChange={(e) => set({ textScale: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <Toggle label={t('settings.readableFont')} checked={s.readableFont} onChange={(readableFont) => set({ readableFont })} />
          <Toggle label={t('settings.reduceMotion')} checked={s.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
          <div>
            <p className="mb-2">{t('settings.hints')}</p>
            <Segmented
              label={t('settings.hints')}
              value={s.hints}
              onChange={(hints) => set({ hints })}
              options={(['auto', 'always', 'never'] as const).map((v) => ({ value: v, label: t(`settings.hintModes.${v}`) }))}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-lg font-bold">{t('settings.sound')}</h2>
          <div>
            <p className="mb-2">{t('settings.keySound')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                label={t('settings.keySound')}
                value={s.keySound}
                onChange={(keySound) => set({ keySound })}
                options={(['normal', 'silent'] as const).map((v) => ({ value: v, label: t(`settings.packs.${v}`) }))}
              />
              <Button
                variant="ghost"
                onClick={() => {
                  audio.unlock();
                  audio.key('letter');
                  window.setTimeout(() => audio.key('letter'), 120);
                  window.setTimeout(() => audio.key('space'), 240);
                }}
              >
                ▶ {t('settings.test')}
              </Button>
            </div>
          </div>
          {(['keys', 'effects', 'music', 'voice'] as const).map((key) => (
            <label key={key} className="block">
              <span className="mb-1 flex justify-between">
                {t(`settings.vol${key[0]!.toUpperCase()}${key.slice(1)}`)}
                <span className="font-mono">{s.volume[key]}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={s.volume[key]}
                onChange={(e) => setVolume(key, Number(e.target.value))}
                onPointerUp={() => key === 'effects' && audio.effect('combo')}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          ))}
          <Toggle label={t('settings.muteAll')} checked={s.muteAll} onChange={(muteAll) => set({ muteAll })} />
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('settings.data')}</h2>
          <p className="font-semibold">{t('settings.recentlyDeleted')}</p>
          {!deleted?.length ? (
            <p className="text-muted">{t('settings.nothing')}</p>
          ) : (
            <ul className="space-y-2">
              {deleted.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <Avatar index={p.avatar} size={36} />
                  <span className="flex-1">
                    {p.name}
                    <span className="block text-sm text-muted">
                      {t('settings.deletedOn', { date: new Date(p.deletedAt!).toLocaleDateString(i18n.language) })}
                    </span>
                  </span>
                  <Button onClick={() => void restoreProfile(p.id)}>{t('common.restore')}</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-2 text-muted">
          <h2 className="text-lg font-bold text-text">{t('settings.about')}</h2>
          <p>
            {t('app.name')} · {t('settings.version', { v: VERSION })}
          </p>
          <p>{t('settings.license')}</p>
          <p className="text-sm">{t('settings.credits')}</p>
        </Card>
      </div>
    </Page>
  );
}
