import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { createHashRouter, Navigate, RouterProvider, useNavigate } from 'react-router';
import ProfilePicker from '../features/profiles/ProfilePicker';
import ProfileEditor from '../features/profiles/ProfileEditor';
import Home from '../features/home/Home';
import ChapterMap from '../features/learn/ChapterMap';
import LessonRoute from '../features/learn/LessonPlayer';
import Settings from '../features/settings/Settings';
import Practice from '../features/practice/Practice';
import Stats from '../features/stats/Stats';
import RaceMenu from '../features/race/RaceMenu';
import Garage from '../features/garage/Garage';
import { useApp, useProfile, useSettings } from '../stores/app';
import { Card, Page } from '../ui/kit';
import { SettingsApplier } from './SettingsApplier';

function RequireProfile({ children }: { children: ReactNode }) {
  const id = useApp((s) => s.profileId);
  const profile = useProfile();
  const navigate = useNavigate();
  useEffect(() => {
    if (!id || profile === null) navigate('/', { replace: true });
  }, [id, profile, navigate]);
  return profile ? <>{children}</> : null;
}

function ComingSoon() {
  const { t } = useTranslation();
  return (
    <Page title={t('soon.title')} back="/home">
      <Card className="text-center">
        <p className="mb-3 text-6xl">🚧</p>
        <p className="text-lg">{t('soon.text')}</p>
      </Card>
    </Page>
  );
}

const guard = (el: ReactNode) => <RequireProfile>{el}</RequireProfile>;

const router = createHashRouter([
  { path: '/', element: <ProfilePicker /> },
  { path: '/profiles/new', element: <ProfileEditor /> },
  { path: '/profiles/:id/edit', element: guard(<ProfileEditor />) },
  { path: '/home', element: guard(<Home />) },
  { path: '/learn', element: guard(<ChapterMap />) },
  { path: '/learn/:lessonId', element: guard(<LessonRoute />) },
  { path: '/settings', element: guard(<Settings />) },
  { path: '/practice', element: guard(<Practice />) },
  { path: '/practice/:mode', element: guard(<Practice />) },
  { path: '/stats', element: guard(<Stats />) },
  { path: '/race', element: guard(<RaceMenu />) },
  { path: '/garage', element: guard(<Garage />) },
  { path: '/soon/:what', element: guard(<ComingSoon />) },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function App() {
  const settings = useSettings();
  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
      <SettingsApplier />
      <RouterProvider router={router} />
    </MotionConfig>
  );
}
