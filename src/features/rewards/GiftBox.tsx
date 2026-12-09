import { useState } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { BADGES, findSkin } from '../../content/rewards';
import { markSeen } from '../../db/learning';
import { updateSettings } from '../../db/profiles';
import type { NewUnlock } from '../../db/unlocks';
import { audio } from '../../engine/audio/AudioEngine';
import { Button, Modal } from '../../ui/kit';

/** The unlock moment (SPEC §10): a gift box opens and shows what was earned. */
export function GiftBox({
  profileId,
  items,
  reduceMotion,
  onClose,
}: {
  profileId: string;
  items: NewUnlock[];
  reduceMotion: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(reduceMotion);
  const close = () => {
    void markSeen(
      profileId,
      items.map((i) => i.itemId),
    );
    onClose();
  };
  const skin = items.find((i) => i.kind === 'skin')?.itemId.slice(5);
  const sound = items.find((i) => i.kind === 'sound')?.itemId.slice(6);

  return (
    <Modal open title={`🎁 ${t('rewards.newTitle')}`} onClose={close}>
      {!open ? (
        <button
          type="button"
          autoFocus
          className="mx-auto flex flex-col items-center gap-3 py-6"
          onClick={() => {
            audio.effect('complete');
            setOpen(true);
          }}
        >
          <motion.span
            className="text-8xl"
            animate={{ rotate: [0, -8, 8, -6, 6, 0] }}
            transition={{ repeat: Infinity, duration: 1.2, repeatDelay: 0.6 }}
          >
            🎁
          </motion.span>
          <span className="font-semibold">{t('rewards.tapToOpen')}</span>
        </button>
      ) : (
        <motion.ul
          initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mb-4 space-y-3"
          data-testid="gift-items"
        >
          {items.map((it) => {
            const id = it.itemId.split(':')[1]!;
            const badge = BADGES.find((b) => b.id === id);
            return (
              <li key={it.itemId} className="flex items-center gap-3 rounded-xl bg-surface2 p-3">
                <span className="flex h-12 w-12 items-center justify-center text-3xl">
                  {it.kind === 'skin' ? (
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-lg border-b-4 font-bold"
                      style={{ background: findSkin(id).key, borderColor: findSkin(id).edge, color: findSkin(id).text }}
                    >
                      Q
                    </span>
                  ) : it.kind === 'sound' ? (
                    '🔊'
                  ) : (
                    (badge?.icon ?? '🏅')
                  )}
                </span>
                <div className="flex-1">
                  <p className="text-xs text-muted">{t(`rewards.kinds.${it.kind}`)}</p>
                  <p className="font-bold">
                    {it.kind === 'skin'
                      ? t(`rewards.skins.${id}`)
                      : it.kind === 'sound'
                        ? t(`rewards.sounds.${id}`)
                        : t(`badges.${id}.name`)}
                  </p>
                  {it.kind === 'badge' && <p className="text-sm text-muted">{t(`badges.${id}.how`)}</p>}
                </div>
                {it.kind === 'sound' && (
                  <Button variant="ghost" onClick={() => audio.preview(id)}>
                    ▶
                  </Button>
                )}
              </li>
            );
          })}
        </motion.ul>
      )}
      {open && (
        <div className="flex justify-end gap-3">
          <Button onClick={close}>{t('rewards.later')}</Button>
          {(skin || sound) && (
            <Button
              variant="primary"
              autoFocus
              onClick={() => {
                void updateSettings(profileId, { ...(skin ? { skin } : {}), ...(sound ? { keySound: sound } : {}) });
                close();
              }}
            >
              {t('rewards.useNow')}
            </Button>
          )}
        </div>
      )}
    </Modal>
  );
}
