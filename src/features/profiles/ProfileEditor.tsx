import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { createProfile, pinFields, softDeleteProfile, updateProfile } from '../../db/profiles';
import { useApp } from '../../stores/app';
import { AVATARS, Avatar } from '../../ui/Avatar';
import { Button, Card, Modal, Page } from '../../ui/kit';

export default function ProfileEditor() {
  const { id } = useParams();
  const existing = useLiveQuery(() => (id ? db.profiles.get(id) : undefined), [id]);
  if (id && existing === undefined) return null;
  return <EditorForm key={existing?.id ?? 'new'} existing={existing ?? undefined} />;
}

function EditorForm({ existing }: { existing?: import('../../db/db').Profile }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const selectProfile = useApp((s) => s.selectProfile);
  const isGuest = !!existing?.isGuest;
  const [name, setName] = useState(isGuest ? '' : (existing?.name ?? ''));
  const [avatar, setAvatar] = useState(existing?.avatar ?? Math.floor(Math.random() * AVATARS.length));
  const [pin, setPin] = useState('');
  const [removePin, setRemovePin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typedName, setTypedName] = useState('');

  const save = async () => {
    if (!name.trim()) return setError(t('profiles.nameRequired'));
    if (pin && pin.length !== 4) return setError(t('profiles.pinMustBe4'));
    if (existing) {
      await updateProfile(existing.id, {
        name: name.trim().slice(0, 20),
        avatar,
        isGuest: undefined,
        ...(pin ? pinFields(pin) : removePin ? { pinHash: undefined, pinSalt: undefined } : {}),
      });
      navigate('/home');
    } else {
      const p = await createProfile({ name: name.trim().slice(0, 20), avatar, pin: pin || undefined });
      selectProfile(p.id);
      navigate('/home');
    }
  };

  const doDelete = async () => {
    if (!existing) return;
    await softDeleteProfile(existing.id);
    selectProfile(null);
    navigate('/');
  };

  return (
    <Page
      title={existing && !isGuest ? t('profiles.editTitle') : t('profiles.newTitle')}
      back={existing ? '/home' : '/'}
    >
      <Card className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar index={avatar} size={72} />
          <label className="flex-1">
            <span className="mb-1 block font-semibold">{t('profiles.name')}</span>
            <input
              autoFocus
              value={name}
              maxLength={20}
              onChange={(e) => {
                setError(null);
                setName(e.target.value);
              }}
              placeholder={t('profiles.namePlaceholder')}
              className="w-full rounded-xl border border-border bg-surface2 px-4 py-3 text-lg"
            />
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 font-semibold">{t('profiles.avatar')}</legend>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {AVATARS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setAvatar(i)}
                aria-pressed={avatar === i}
                aria-label={`${i + 1}`}
                className={`flex items-center justify-center rounded-full p-1 transition ${
                  avatar === i ? 'ring-4 ring-accent' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Avatar index={i} size={44} />
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1 block font-semibold">
            {existing?.pinHash ? t('profiles.pinNew') : t('profiles.pin')}
          </span>
          <input
            inputMode="numeric"
            type="password"
            maxLength={4}
            value={pin}
            onChange={(e) => {
              setError(null);
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            className="w-40 rounded-xl border border-border bg-surface2 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em]"
          />
          <span className="mt-1 block text-sm text-muted">{t('profiles.pinHelp')}</span>
        </label>
        {existing?.pinHash && !pin && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={removePin} onChange={(e) => setRemovePin(e.target.checked)} />
            {t('profiles.removePin')}
          </label>
        )}

        {error && <p className="text-error">✕ {error}</p>}

        <div className="flex flex-wrap justify-between gap-3">
          {existing && !isGuest ? (
            <Button variant="ghost" className="text-error" onClick={() => setConfirmDelete(true)}>
              {t('profiles.deleteProfile')}
            </Button>
          ) : (
            <span />
          )}
          <Button variant="primary" onClick={() => void save()}>
            {t('common.save')}
          </Button>
        </div>
      </Card>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t('profiles.deleteProfile')}>
        <p className="mb-3 text-muted">{t('profiles.deleteConfirm', { name: existing?.name })}</p>
        <input
          autoFocus
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          className="mb-4 w-full rounded-xl border border-border bg-surface2 px-4 py-3"
          aria-label={t('profiles.name')}
        />
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" disabled={typedName.trim() !== existing?.name} onClick={() => void doDelete()}>
            {t('common.delete')}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}
