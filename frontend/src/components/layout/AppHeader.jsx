import { ChevronDown, LogOut, Menu, Plus, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ALL_ORG_TYPES, labelOf } from '../../lib/constants.js';
import { useDashboard } from '../../api/hooks.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTitleBadge } from '../../hooks/useDocumentTitle.js';
import { cx } from '../../lib/cx.js';
import { ButtonLink } from '../ui/Button.jsx';
import { Logo } from './Logo.jsx';

function useNavItems() {
  const { user, isDonor } = useAuth();
  const { data } = useDashboard({ enabled: Boolean(user) });

  if (!user) return [{ to: '/browse', label: 'Find food' }];
  if (isDonor) {
    return [
      { to: '/overview', label: 'Overview' },
      { to: '/listings', label: 'My listings' },
      { to: '/requests', label: 'Requests', badge: data?.summary.pendingRequests },
    ];
  }
  return [
    { to: '/overview', label: 'Overview' },
    { to: '/browse', label: 'Find food' },
    { to: '/requests', label: 'My requests', badge: data?.summary.upcomingPickups },
  ];
}

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

function AccountMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const signOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="account-menu" ref={ref}>
      <button type="button" className="account-menu__trigger" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="avatar" aria-hidden>
          {initials(user.organization.name)}
        </span>
        <span className="account-menu__name">{user.organization.name}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <div className="account-menu__panel" role="menu">
          <div className="account-menu__who">
            <strong>{user.name}</strong>
            <span>{labelOf(ALL_ORG_TYPES, user.organization.type)} · {user.city}</span>
          </div>
          <NavLink to="/account" className="account-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            <UserRound size={16} aria-hidden /> Account settings
          </NavLink>
          <button type="button" className="account-menu__item" role="menuitem" onClick={signOut}>
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppHeader() {
  const { user, isDonor, logout } = useAuth();
  const items = useNavItems();
  const [mobileOpen, setMobileOpen] = useState(false);
  // Donors see waiting requests in the browser tab, so a backgrounded tab still signals new work.
  useTitleBadge(isDonor ? items.find((i) => i.to === '/requests')?.badge : 0);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const navLinks = items.map((item) => (
    <NavLink key={item.to} to={item.to} className={({ isActive }) => cx('nav__link', isActive && 'is-active')}>
      {item.label}
      {item.badge > 0 && <span className="nav__badge">{item.badge}</span>}
    </NavLink>
  ));

  return (
    <header className="app-header">
      <div className="app-header__inner container">
        <Logo to={user ? '/overview' : '/'} />
        <nav className="nav nav--desktop" aria-label="Main">
          {navLinks}
        </nav>

        <div className="app-header__end">
          {user ? (
            <>
              {isDonor && (
                <ButtonLink to="/listings/new" variant="primary" icon={Plus} className="hide-mobile">
                  List surplus food
                </ButtonLink>
              )}
              <div className="hide-mobile">
                <AccountMenu />
              </div>
            </>
          ) : (
            <div className="hide-mobile app-header__guest">
              <NavLink to="/login" className="nav__link">
                Sign in
              </NavLink>
              <ButtonLink to="/register" variant="primary">
                Join Spareplate
              </ButtonLink>
            </div>
          )}
          <button
            type="button"
            className="icon-button show-mobile"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-nav show-mobile" aria-label="Main">
          {navLinks}
          {user ? (
            <>
              {isDonor && (
                <NavLink to="/listings/new" className="nav__link">
                  List surplus food
                </NavLink>
              )}
              <NavLink to="/account" className="nav__link">
                Account settings
              </NavLink>
              <button
                type="button"
                className="nav__link"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
              >
                Sign out
              </button>
              <p className="mobile-nav__who">Signed in as {user.organization.name}</p>
            </>
          ) : (
            <>
              <NavLink to="/login" className="nav__link">
                Sign in
              </NavLink>
              <NavLink to="/register" className="nav__link">
                Join Spareplate
              </NavLink>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
