import { Suspense, useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingRows } from '../ui/Feedback.jsx';
import { AppHeader } from './AppHeader.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export const PageLoader = () => (
  <div className="container page">
    <LoadingRows rows={5} />
  </div>
);

export function AppLayout() {
  const { pathname } = useLocation();
  return (
    <div className="app">
      <ScrollToTop />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <AppHeader />
      <main id="main" className="app-main">
        {/* Keyed by path so navigating away from a crashed page recovers. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="app-footer">
        <div className="container app-footer__inner">
          <span>Spareplate · surplus food exchange</span>
          <span>List only food that has been stored and handled safely, following FSSAI food donation guidelines.</span>
        </div>
      </footer>
    </div>
  );
}

/** Restricts a route to signed-in users, optionally of one role. */
export function RequireAuth({ role }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) return <Navigate to="/overview" replace />;
  return <Outlet />;
}

/**
 * Sends users who arrive already signed in from public entry pages to their overview.
 * Someone who signs in or registers on the page itself is left to that page's own redirect.
 */
export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  const shownToGuest = useRef(false);
  if (isLoading) return <PageLoader />;
  if (user && !shownToGuest.current) return <Navigate to="/overview" replace />;
  if (!user) shownToGuest.current = true;
  return children;
}
