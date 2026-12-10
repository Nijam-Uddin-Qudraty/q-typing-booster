import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { findSkin, SKINS, SOUND_PACKS } from '../../content/rewards';
import { downloadQtb, exportProfiles, importQtb } from '../../db/backup';
import { unlockedPacks, unlockedSkins, useUnlocks } from '../../db/unlocks';
import { canSpeak } from '../../engine/audio/voice';
import { db, type Settings as S } from '../../db/db';
import { resetProgress, restoreProfile, updateSettings } from '../../db/profiles';
import { audio } from '../../engine/audio/AudioEngine';
import { useProfile } from '../../stores/app';
import { Avatar } from '../../ui/Avatar';
import { Button, Card, Modal, Page, Segmented, Toggle } from '../../ui/kit';
import { RECENTLY_DELETED_DAYS } from '../../config/game';
import { APP_VERSION } from '../../config/version';
import { InstallAppCard } from '../pwa/PwaUpdate';
import { isTauri } from '../../engine/platform';

const VERSION = APP_VERSION;

export default function Settings() {
  const { t, i18n } = useTranslation();
  const profile = useProfile();
  const deleted = useLiveQuery(async () => {
    const cutoff = Date.now() - RECENTLY_DELETED_DAYS * 864e5;
    return (await db.profiles.toArray()).filter((p) => p.deletedAt && p.deletedAt > cutoff);
  }, []);
  const unlocks = useUnlocks(profile?.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dataMsg, setDataMsg] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetName, setResetName] = useState('');
  if (!profile) return null;
  const skins = unlockedSkins(unlocks);
  const packs = unlockedPacks(unlocks);
  const voiceLang = s0(profile.settings.voiceLang, profile.settings.language);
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
          <div>
            <p className="mb-2">{t('settings.keyboardSkin')}</p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t('settings.keyboardSkin')}>
              {SKINS.map((sk) => {
                const open = skins.includes(sk.id);
                const on = s.skin === sk.id;
                return (
                  <li key={sk.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!open}
                      title={open ? undefined : t('rewards.lockedHint', { n: sk.chapter })}
                      onClick={() => set({ skin: sk.id })}
                      className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left text-sm disabled:opacity-50 ${on ? 'border-accent bg-accent/15' : 'border-border'}`}
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-b-4 font-bold"
                        style={sk.key ? { background: findSkin(sk.id).key, borderColor: sk.edge, color: sk.text } : { background: 'var(--key)', borderColor: 'var(--key-edge)', color: 'var(--key-text)' }}
                      >
                        {open ? 'Q' : '🔒'}
                      </span>
                      <span>
                        {on ? '✓ ' : ''}
                        {t(`rewards.skins.${sk.id}`)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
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
                options={SOUND_PACKS.filter((p) => packs.includes(p.id)).map((p) => ({ value: p.id, label: t(`rewards.sounds.${p.id}`) }))}
              />
              <Button
                variant="ghost"
                onClick={() => {
                  audio.unlock();
                  audio.preview(s.keySound);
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

        <Card className="space-y-4">
          <h2 className="text-lg font-bold">{t('settings.voice')}</h2>
          <Toggle label={t('settings.voiceOn')} checked={s.voiceOn} onChange={(voiceOn) => set({ voiceOn })} />
          <div>
            <p className="mb-2">{t('settings.voiceLang')}</p>
            <Segmented
              label={t('settings.voiceLang')}
              value={s.voiceLang}
              onChange={(v) => set({ voiceLang: v })}
              options={(['app', 'en', 'bn'] as const).map((v) => ({ value: v, label: t(`settings.voiceLangs.${v}`) }))}
            />
          </div>
          {s.voiceOn && !canSpeak(voiceLang) && <p className="text-sm text-muted">ℹ {t('settings.noVoice')}</p>}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-bold">{t('settings.data')}</h2>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={async () => {
                downloadQtb(await exportProfiles([profile.id]), profile.name.replace(/[^\w-]+/g, '_') || 'profile');
              }}
            >
              ⬇ {t('settings.exportData')}
            </Button>
            <Button onClick={() => fileInput.current?.click()}>⬆ {t('settings.importData')}</Button>
            <input
              ref={fileInput}
              type="file"
              accept=".qtb,application/json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                  const n = await importQtb(await f.text());
                  setDataMsg(t('settings.importOk', { n }));
                } catch {
                  setDataMsg(t('settings.importBad'));
                }
              }}
            />
          </div>
          {dataMsg && <p role="status">{dataMsg}</p>}
          {!profile.isGuest && (
            <div>
              <Button variant="danger" onClick={() => setResetOpen(true)}>
                {t('settings.resetProgress')}
              </Button>
              <p className="mt-1 text-sm text-muted">{t('settings.resetHelp')}</p>
            </div>
          )}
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

        <InstallAppCard />

        {isTauri() && (
          <Card className="space-y-3">
            <h2 className="text-lg font-bold">{t('update.title')}</h2>
            <Toggle label={t('update.check')} checked={s.updateCheck} onChange={(updateCheck) => set({ updateCheck })} />
            <p className="text-sm text-muted">{t('update.privacy')}</p>
          </Card>
        )}

        <Card className="space-y-2 text-muted">
          <h2 className="text-lg font-bold text-text">{t('settings.about')}</h2>
          <p>
            {t('app.name')} · {t('settings.version', { v: VERSION })}
          </p>
          <p>{t('settings.license')}</p>
          <p className="text-sm">{t('settings.credits')}</p>
        </Card>
      </div>
      <Modal open={resetOpen} title={t('settings.resetProgress')} onClose={() => setResetOpen(false)}>
        <p className="mb-3">{t('settings.resetConfirm', { name: profile.name })}</p>
        <input
          className="mb-4 w-full rounded-xl border border-border bg-surface2 p-2"
          value={resetName}
          onChange={(e) => setResetName(e.target.value)}
          aria-label={t('profiles.name')}
        />
        <div className="flex justify-end gap-3">
          <Button onClick={() => setResetOpen(false)}>{t('common.cancel')}</Button>
          <Button
            variant="danger"
            disabled={resetName.trim() !== profile.name}
            onClick={async () => {
              await resetProgress(profile.id);
              setResetOpen(false);
              setResetName('');
            }}
          >
            {t('settings.resetProgress')}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}

function s0(v: 'app' | 'en' | 'bn', lang: 'en' | 'bn'): 'en' | 'bn' {
  return v === 'app' ? lang : v;
}
