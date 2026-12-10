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
import HostRoom from '../features/race/lan/HostRoom';
import JoinRoom from '../features/race/lan/JoinRoom';
import ConnectionHelp from '../features/race/lan/ConnectionHelp';
import { useApp, useProfile, useSettings } from '../stores/app';
import { Card, Page } from '../ui/kit';
import { SettingsApplier } from './SettingsApplier';
import { PwaUpdate } from '../features/pwa/PwaUpdate';
import { KeyboardWatcher } from '../features/keyboard/KeyboardWatcher';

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

// The game QR opens http://<ip>:7420/?join=1 (ARCHITECTURE §5.3): go straight to Join.
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('join') && (!window.location.hash || window.location.hash === '#/')) {
  window.location.hash = '#/race/join';
}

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
  { path: '/race/host', element: guard(<HostRoom />) },
  // Browsers that open the host's page may not have a player profile yet.
  { path: '/race/join', element: <JoinRoom /> },
  { path: '/race/help', element: <ConnectionHelp /> },
  { path: '/garage', element: guard(<Garage />) },
  { path: '/soon/:what', element: guard(<ComingSoon />) },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function App() {
  const settings = useSettings();
  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
      <SettingsApplier />
      <KeyboardWatcher />
      <PwaUpdate />
      <RouterProvider router={router} />
    </MotionConfig>
  );
}
