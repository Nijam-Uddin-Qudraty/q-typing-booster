import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Profile } from '../../db/db';
import { checkPin, cleanUpProfiles, createProfile, updateProfile } from '../../db/profiles';
import { levelFromXp } from '../../engine/progress/levels';
import { useApp } from '../../stores/app';
import { Avatar } from '../../ui/Avatar';
import { Button, Modal, Segmented } from '../../ui/kit';
import { MAX_PROFILES } from '../../config/game';

export default function ProfilePicker() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { selectProfile, device, setDevice } = useApp();
  const [ready, setReady] = useState(false);
  const [pinFor, setPinFor] = useState<Profile | null>(null);

  useEffect(() => {
    selectProfile(null);
    void cleanUpProfiles().then(() => setReady(true));
  }, [selectProfile]);

  const profiles = useLiveQuery(
    async () =>
      ready
        ? (await db.profiles.toArray())
            .filter((p) => !p.deletedAt && !p.isGuest)
            .sort((a, b) => a.createdAt - b.createdAt)
        : [],
    [ready],
  );

  const enter = (p: Profile) => {
    selectProfile(p.id);
    navigate('/home');
  };

  const choose = (p: Profile) => (p.pinHash ? setPinFor(p) : enter(p));

  const startGuest = async () => {
    const guest = await createProfile({ name: t('profiles.guest'), avatar: 15, isGuest: true });
    enter(guest);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-8">
      <header className="glass-bar mb-10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-gradient text-sm font-bold tracking-widest uppercase">{t('app.name')}</p>
          <p className="text-muted">{t('app.tagline')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Segmented
            label={t('settings.language')}
            value={device.language}
            onChange={(language) => setDevice({ language })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'bn', label: 'বাংলা' },
            ]}
          />
          <Segmented
            label={t('settings.theme')}
            value={device.theme}
            onChange={(theme) => setDevice({ theme })}
            options={[
              { value: 'system', label: '🖥' },
              { value: 'dark', label: '🌙' },
              { value: 'light', label: '☀️' },
            ]}
          />
        </div>
      </header>

      <h1 className="mb-8 text-center text-4xl font-bold">{t('profiles.title')}</h1>

      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {(profiles ?? []).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => choose(p)}
              className="group flex w-full flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-5 transition hover:-translate-y-1 hover:border-accent"
            >
              <Avatar index={p.avatar} size={84} />
              <span className="text-lg font-semibold">
                {p.pinHash ? '🔒 ' : ''}
                {p.name}
              </span>
              <span className="text-sm text-muted">
                {t('profiles.level', { level: levelFromXp(p.xp).level })}
              </span>
            </button>
          </li>
        ))}
        {(profiles?.length ?? 0) < MAX_PROFILES && (
          <li>
            <button
              type="button"
              onClick={() => navigate('/profiles/new')}
              className="flex h-full min-h-44 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border p-5 text-muted transition hover:border-accent hover:text-text"
            >
              <span className="text-5xl leading-none">＋</span>
              <span className="font-semibold">{t('profiles.addPerson')}</span>
            </button>
          </li>
        )}
        <li>
          <button
            type="button"
            onClick={() => void startGuest()}
            className="flex h-full min-h-44 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface/50 p-5 text-muted transition hover:border-accent hover:text-text"
          >
            <span className="text-4xl">👤</span>
            <span className="font-semibold">{t('profiles.guest')}</span>
          </button>
        </li>
      </ul>

      {pinFor && <PinDialog profile={pinFor} onClose={() => setPinFor(null)} onOk={() => enter(pinFor)} />}
    </div>
  );
}

function PinDialog({ profile, onClose, onOk }: { profile: Profile; onClose: () => void; onOk: () => void }) {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [typedName, setTypedName] = useState('');

  const submit = () => {
    if (checkPin(profile, pin)) onOk();
    else {
      setError(true);
      setPin('');
    }
  };

  const removePin = async () => {
    await updateProfile(profile.id, { pinHash: undefined, pinSalt: undefined });
    onOk();
  };

  return (
    <Modal open onClose={onClose} title={forgot ? t('profiles.forgotPin') : t('profiles.enterPin', { name: profile.name })}>
      {!forgot ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <input
            autoFocus
            inputMode="numeric"
            type="password"
            maxLength={4}
            value={pin}
            onChange={(e) => {
              setError(false);
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="w-full rounded-xl border border-border bg-surface2 px-4 py-3 text-center font-mono text-3xl tracking-[0.6em]"
            aria-label={t('profiles.pin')}
          />
          {error && <p className="text-error">✕ {t('profiles.wrongPin')}</p>}
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={() => setForgot(true)}>
              {t('profiles.forgotPin')}
            </Button>
            <div className="flex gap-2">
              <Button onClick={onClose}>{t('common.cancel')}</Button>
              <Button variant="primary" type="submit" disabled={pin.length !== 4}>
                {t('common.continue')}
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-muted">{t('profiles.forgotHelp')}</p>
          <input
            autoFocus
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder={profile.name}
            className="w-full rounded-xl border border-border bg-surface2 px-4 py-3"
            aria-label={t('profiles.name')}
          />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setForgot(false)}>{t('common.back')}</Button>
            <Button variant="danger" disabled={typedName.trim() !== profile.name} onClick={() => void removePin()}>
              {t('profiles.removePinConfirm')}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
