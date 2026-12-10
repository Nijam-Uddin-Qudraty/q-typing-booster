import { useLiveQuery } from 'dexie-react-hooks';
import { dueKeys } from '../../db/learning';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CHAPTERS } from '../../content/curriculum';
import { levelFromXp } from '../../engine/progress/levels';
import { useProfile } from '../../stores/app';
import { Avatar } from '../../ui/Avatar';
import { Button, Card, KeyCap, ProgressBar } from '../../ui/kit';
import { keyName, lessonTitle } from '../learn/lessonText';
import { chapterComplete, currentLesson, useLessonProgress } from '../learn/progress';
import { UpdateNotice } from '../pwa/UpdateNotice';

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const progress = useLessonProgress(profile?.id);
  const due = useLiveQuery(async () => (profile ? dueKeys(profile.id) : []), [profile?.id]);
  if (!profile || !progress) return null;

  const lvl = levelFromXp(profile.xp);
  const next = currentLesson(progress);
  const raceOpen = chapterComplete(4, progress);
  const ch4 = CHAPTERS[4]!;
  const ch4Done = ch4.lessons.filter((l) => progress.get(l.id)?.status).length;

  const tiles: { icon: string; label: string; to: string; note?: string; disabled?: boolean }[] = [
    { icon: '📚', label: t('home.learn'), to: '/learn' },
    { icon: '⌨️', label: t('home.practice'), to: '/practice' },
    {
      icon: '🏁',
      label: t('home.race'),
      to: '/race',
      note: raceOpen ? undefined : t('home.raceLocked'),
      disabled: !raceOpen,
    },
    { icon: '🚗', label: t('home.garage'), to: '/garage' },
    { icon: '📊', label: t('home.stats'), to: '/stats' },
    { icon: '⚙️', label: t('home.settings'), to: '/settings' },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <UpdateNotice />
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar index={profile.avatar} size={64} />
        <div className="min-w-48 flex-1">
          <h1 className="text-2xl font-bold">{t('home.hello', { name: profile.name })}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span className="font-semibold text-text">{t('profiles.level', { level: lvl.level })}</span>
            <ProgressBar value={lvl.needed ? lvl.intoLevel / lvl.needed : 1} className="w-40" />
            <span>{t('home.xp', { xp: lvl.intoLevel, needed: lvl.needed })}</span>
            {profile.streakDays > 0 && <span>🔥 {t('home.streak', { count: profile.streakDays })}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {!profile.isGuest && (
            <Button variant="ghost" onClick={() => navigate(`/profiles/${profile.id}/edit`)}>
              ✏️ {t('profiles.edit')}
            </Button>
          )}
          <Button variant="ghost" onClick={() => navigate('/')}>
            👥 {t('profiles.switch')}
          </Button>
        </div>
      </header>

      {profile.isGuest && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-accent2">
          <p>👤 {t('profiles.guestNote')}</p>
          <Button onClick={() => navigate(`/profiles/${profile.id}/edit`)}>{t('profiles.saveGuest')}</Button>
        </Card>
      )}

      <Card className="mb-6 glow">
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted">
                {t('home.nextLesson')} · {t('chapters.label', { n: next.chapter })}: {t(`chapters.${next.chapter}`)}
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                {next.id} · {lessonTitle(next, t)}
              </h2>
              {next.newKeys.length > 0 && (
                <div className="mt-2 flex gap-1">
                  {next.newKeys.map((k) => (
                    <KeyCap key={k}>{keyName(k, t)}</KeyCap>
                  ))}
                </div>
              )}
            </div>
            <Button variant="primary" className="px-8 text-lg" autoFocus onClick={() => navigate(`/learn/${next.id}`)} data-testid="continue">
              ▶ {t('home.continue')}
            </Button>
          </div>
        ) : (
          <p className="text-lg">🎉 {t('home.allDone')}</p>
        )}
      </Card>

      {(due?.length ?? 0) > 0 && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">🔁 {t('home.reviewDue', { count: due!.length })}</p>
          <Button onClick={() => navigate('/practice/review')} data-testid="review-due">
            {t('practice.daily')}
          </Button>
        </Card>
      )}

      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tiles.map((tile) => (
          <li key={tile.to}>
            <button
              type="button"
              disabled={tile.disabled}
              onClick={() => navigate(tile.to)}
              className="flex h-full w-full flex-col items-start gap-1 rounded-2xl border border-border bg-surface p-5 text-left transition enabled:hover:-translate-y-1 enabled:hover:border-accent disabled:opacity-60"
            >
              <span className="text-3xl" aria-hidden="true">
                {tile.icon}
              </span>
              <span className="text-lg font-bold">{tile.label}</span>
              {tile.note && (
                <span className="text-sm text-muted">
                  {tile.disabled ? '🔒 ' : ''}
                  {tile.note}
                </span>
              )}
              {tile.disabled && <ProgressBar value={ch4Done / ch4.lessons.length} className="mt-2 w-full" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
