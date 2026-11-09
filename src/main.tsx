import React, { lazy, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/roboto/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import '@fontsource-variable/ibm-plex-sans/index.css';
import '@fontsource-variable/manrope/index.css';
import RootLayout from './app/layout';
import { ModulesProvider, useModules } from './contexts/ModulesContext';
import { renderModuleRoutes } from './components/modules/module-routes';
import DeviceDetailsLayout from './app/devices/details/layout';
import { LoadingBar } from '@/components/shared/LoadingBar';

const pageModules = import.meta.glob<{ default: React.ComponentType }>('./app/**/page.tsx');
const pages = Object.entries(pageModules).map(([file, load]) => ({
  path: file.replace(/^\.\/app/, '').replace(/\/page\.tsx$/, '') || '/',
  Page: lazy(load),
}));

/** First path segments owned by built-in pages; external modules may not mount under them. */
const reservedFirstSegments = [...new Set(pages.map(({ path }) => path.split('/')[1]).filter(Boolean))];

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    if (location.state?.preserveScroll) return;
    document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [location.key, location.state]);

  return null;
}

function PageLoader() {
  return (
    // flex-1 fills the layout's content column, so the bar is centred in the visible content area.
    <div role="status" aria-label="Loading page" className="flex min-h-64 w-full flex-1 items-center justify-center">
      <LoadingBar />
    </div>
  );
}

function LegacyKmsKeysRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={`${pathname.replace(/^\/kms\/keys/, '/kms')}${search}${hash}`} />;
}

function AppRoutes() {
  const { status, modules } = useModules();

  // Wait for the manifest so a deep link into an external module is not shown as "Page not found".
  if (status === 'loading') return <PageLoader />;

  return (
    <>
      <ScrollToTop />
      <Routes>
        {pages.filter(({ path }) => !path.startsWith('/devices/details')).map(({ path, Page }) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="/devices/details" element={<DeviceDetailsLayout><Suspense fallback={<PageLoader />}><Outlet /></Suspense></DeviceDetailsLayout>}>
          {pages.filter(({ path }) => path.startsWith('/devices/details')).map(({ path, Page }) => (
            path === '/devices/details'
              ? <Route key={path} index element={<Page />} />
              : <Route key={path} path={path.slice('/devices/details/'.length)} element={<Page />} />
          ))}
        </Route>
        <Route path="/kms/keys/*" element={<LegacyKmsKeysRedirect />} />
        {renderModuleRoutes(modules)}
        <Route path="*" element={<main className="p-6"><h1 className="text-lg font-semibold">Page not found</h1><Link to="/" className="text-primary underline">Go to dashboard</Link></main>} />
      </Routes>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <ModulesProvider reservedFirstSegments={reservedFirstSegments}>
  <BrowserRouter>
    <RootLayout>
      {/* The layout renders its children inside the content area, so a page chunk that is still
          loading suspends only the page, not the sidebar and header. */}
      <Suspense fallback={<PageLoader />}>
        <AppRoutes />
      </Suspense>
    </RootLayout>
  </BrowserRouter>
  </ModulesProvider>,
);
