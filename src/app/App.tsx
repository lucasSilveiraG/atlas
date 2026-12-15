import { useEffect } from 'react';
import { createHashRouter, Link, RouterProvider, useRouteError } from 'react-router';
import { ConfirmHost, PromptHost, ToastHost } from '../components/ui/Misc';
import { t } from '../i18n';
import { useUI } from '../stores/uiStore';
import { HomePage } from './home/HomePage';
import { UniverseLayout } from './layout/UniverseLayout';

function RouteError() {
  const err = useRouteError() as { status?: number; message?: string } | undefined;
  const notFound = err?.status === 404;
  return (
    <div className="mx-auto max-w-lg p-10 text-center">
      <h1 className="font-display text-3xl font-semibold">{t(notFound ? 'error.notFound.title' : 'error.generic.title')}</h1>
      <p className="mt-2 text-sm text-muted">
        {t(notFound ? 'error.notFound.text' : 'error.generic.text')}
      </p>
      {!notFound && err?.message && <pre className="mt-4 overflow-auto rounded-lg bg-surface-2 p-3 text-left text-xs text-muted">{err.message}</pre>}
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/" className="rounded-xl bg-accent px-4 py-2 font-medium text-accent-ink">
          {t('action.backToUniverses')}
        </Link>
        <button className="rounded-xl border border-line px-4 py-2" onClick={() => window.location.reload()}>
          {t('action.reload')}
        </button>
      </div>
    </div>
  );
}

const router = createHashRouter([
  { path: '/', element: <HomePage />, errorElement: <RouteError /> },
  { path: '/settings', lazy: () => import('./pages/SettingsPage').then((m) => ({ Component: m.SettingsPage })), errorElement: <RouteError /> },
  { path: '/print/:uid/:rid', lazy: () => import('./pages/PrintPage').then((m) => ({ Component: m.PrintPage })), errorElement: <RouteError /> },
  {
    path: '/u/:uid',
    element: <UniverseLayout />,
    errorElement: <RouteError />,
    children: [
      { errorElement: <RouteError />, children: [
        { index: true, lazy: () => import('./pages/OverviewPage').then((m) => ({ Component: m.OverviewPage })) },
        { path: 'universe', lazy: () => import('./pages/UniversePage').then((m) => ({ Component: m.UniversePage })) },
        { path: 'ideas', lazy: () => import('./pages/IdeasPage').then((m) => ({ Component: m.IdeasPage })) },
        { path: 'connections', lazy: () => import('./pages/ConnectionsPage').then((m) => ({ Component: m.ConnectionsPage })) },
        { path: 'consistency', lazy: () => import('./pages/ConsistencyPage').then((m) => ({ Component: m.ConsistencyPage })) },
        { path: 'media', lazy: () => import('./pages/MediaPage').then((m) => ({ Component: m.MediaPage })) },
        { path: 'search', lazy: () => import('./pages/SearchPage').then((m) => ({ Component: m.SearchPage })) },
        { path: 'm/:moduleId', lazy: () => import('./pages/ModulePage').then((m) => ({ Component: m.ModulePage })) },
        { path: 'm/:moduleId/:tool', lazy: () => import('./pages/ModulePage').then((m) => ({ Component: m.ModulePage })) },
        { path: 'r/:rid', lazy: () => import('./records/RecordPage').then((m) => ({ Component: m.RecordPage })) },
        { path: 'maps/:mid', lazy: () => import('../modules/maps/MapEditor').then((m) => ({ Component: m.MapEditorPage })) },
      ] },
    ],
  },
  { path: '*', element: <RouteError />, loader: () => { throw new Response('', { status: 404 }); }, errorElement: <RouteError /> },
]);

/** Aplica preferências visuais (tema, movimento, fonte) ao documento. */
function usePreferences() {
  const theme = useUI((s) => s.theme);
  const motion = useUI((s) => s.motion);
  const fontScale = useUI((s) => s.fontScale);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.dataset.motion = motion;
    el.dataset.font = fontScale;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0f17' : '#f3eee3');
  }, [theme, motion, fontScale]);
}

export function App() {
  usePreferences();
  return (
    <>
      <RouterProvider router={router} />
      <ToastHost />
      <ConfirmHost />
      <PromptHost />
    </>
  );
}
