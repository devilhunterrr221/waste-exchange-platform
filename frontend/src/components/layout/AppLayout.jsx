import { Suspense, useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingRows } from '../ui/Feedback.jsx';
import { CommandBar } from './CommandBar.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export const PageLoader = () => (
  <div className="mx-auto max-w-[1600px] px-4 py-8 lg:px-6">
    <LoadingRows rows={5} className="panel" />
  </div>
);

export function AppLayout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <a href="#main" className="sr-only z-[2000] rounded bg-charcoal px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <CommandBar />
      <main id="main" className="flex-1">
        {/* Keyed by path so navigating away from a crashed page recovers. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      {pathname !== '/console' && (
        <footer className="border-t border-line bg-alabaster">
          <div className="mx-auto flex max-w-[1600px] flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-4 text-[12px] text-muted lg:px-6">
            <span>Spare Plate · surplus food rescue</span>
            <span>Hot food is held at 60°C or above and chilled food at 5°C or below, as per FSSAI food donation guidelines.</span>
          </div>
        </footer>
      )}
    </div>
  );
}

/** Page container used by every non-console screen. */
export function Page({ children, narrow = false }) {
  return <div className={`mx-auto w-full px-4 py-6 lg:px-6 lg:py-8 ${narrow ? 'max-w-4xl' : 'max-w-[1360px]'}`}>{children}</div>;
}

/** Restricts a route to signed-in users, optionally holding one role. */
export function RequireAuth({ role }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && !user.roles.includes(role)) return <Navigate to="/console" replace />;
  return <Outlet />;
}

/**
 * Sends users who arrive already signed in from public entry pages to the console.
 * Someone who signs in or registers on the page itself is left to that page's own redirect.
 */
export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  const shownToGuest = useRef(false);
  if (isLoading) return <PageLoader />;
  if (user && !shownToGuest.current) return <Navigate to="/console" replace />;
  if (!user) shownToGuest.current = true;
  return children;
}
