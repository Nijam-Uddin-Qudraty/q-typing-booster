import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CHAPTERS } from '../../content/curriculum';
import { useProfile } from '../../stores/app';
import { Button, Card, KeyCap, Modal, Page } from '../../ui/kit';
import { keyName, lessonTitle } from './lessonText';
import { chapterComplete, currentLesson, isUnlocked, useLessonProgress } from './progress';

export default function ChapterMap() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const progress = useLessonProgress(profile?.id);
  const [tipFor, setTipFor] = useState<number | null>(null);
  if (!progress) return null;
  const current = currentLesson(progress);

  return (
    <Page title={t('home.learn')} back="/home" wide>
      <div className="space-y-6">
        {CHAPTERS.map((ch) => {
          const complete = chapterComplete(ch.id, progress);
          const keys = ch.lessons.flatMap((l) => l.newKeys);
          return (
            <Card key={ch.id} className={ch.available ? '' : 'opacity-60'}>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-muted">{t('chapters.label', { n: ch.id })}</p>
                  <h2 className="text-xl font-bold">
                    {complete ? '✅ ' : ''}
                    {t(`chapters.${ch.id}`)}
                  </h2>
                  {keys.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {keys.map((k) => (
                        <KeyCap key={k} small>
                          {keyName(k, t)}
                        </KeyCap>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right text-sm text-muted">
                  {ch.goalWpm > 0 && <p>{t('chapters.goal', { wpm: ch.goalWpm })}</p>}
                  {ch.reward && (
                    <p>
                      🎁{' '}
                      {t('chapters.reward', {
                        skin: t(`rewards.skins.${ch.reward.skin}`),
                        sound: t(`rewards.sounds.${ch.reward.sound}`),
                      })}
                    </p>
                  )}
                  {complete && (
                    <Button variant="ghost" className="mt-1" onClick={() => setTipFor(ch.id)}>
                      💡 {t('chapters.tip')}
                    </Button>
                  )}
                </div>
              </div>

              {!ch.available ? (
                <p className="text-muted">🚧 {t('chapters.comingSoon')}</p>
              ) : (
                <ol className="relative flex flex-wrap gap-x-3 gap-y-5">
                  {ch.lessons.map((lesson) => {
                    const p = progress.get(lesson.id);
                    const unlocked = isUnlocked(lesson, progress);
                    const isCurrent = current?.id === lesson.id;
                    return (
                      <li key={lesson.id} className="flex w-24 flex-col items-center text-center">
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => navigate(`/learn/${lesson.id}`)}
                          aria-label={`${lesson.id} ${lessonTitle(lesson, t)}`}
                          data-testid={`lesson-${lesson.id}`}
                          className={`flex h-16 w-16 items-center justify-center rounded-full border-2 font-mono text-lg font-bold transition ${
                            isCurrent
                              ? 'glow animate-pulse border-accent bg-accent text-on-accent'
                              : p?.status === 'passed' || p?.status === 'skipped'
                                ? 'border-success bg-success/15 hover:scale-105'
                                : p?.status === 'review'
                                  ? 'border-accent2 bg-accent2/15 hover:scale-105'
                                  : unlocked
                                    ? 'border-accent bg-surface2 hover:scale-105'
                                    : 'border-border bg-surface2 text-muted'
                          }`}
                        >
                          {!unlocked ? '🔒' : p?.status === 'review' ? '🔁' : lesson.id}
                        </button>
                        <span className="mt-1 text-xs leading-tight">{lessonTitle(lesson, t)}</span>
                        <span className="text-xs" aria-label={`${p?.stars ?? 0} / 3`}>
                          {lesson.kind === 'guide'
                            ? p?.status
                              ? '✓'
                              : ''
                            : [0, 1, 2].map((i) => (i < (p?.stars ?? 0) ? '★' : '☆')).join('')}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          );
        })}
      </div>

      <Modal open={tipFor !== null} onClose={() => setTipFor(null)} title={`💡 ${t('chapters.tip')}`}>
        <p className="mb-4 text-lg">{tipFor !== null ? t(`tips.${tipFor}`) : ''}</p>
        <div className="flex justify-end">
          <Button variant="primary" autoFocus onClick={() => setTipFor(null)}>
            {t('common.close')}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}
