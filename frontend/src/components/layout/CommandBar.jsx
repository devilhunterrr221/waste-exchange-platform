import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, HandHeart, LogOut, Menu, Plus, Sprout, Store, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useConsole } from '../../api/hooks.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDrawers } from '../../context/DrawerContext.jsx';
import { useView } from '../../context/ViewContext.jsx';
import { useTitleBadge } from '../../hooks/useDocumentTitle.js';
import { ALL_ORG_TYPES, ROLE_VIEW_LABELS, labelOf } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatTime } from '../../lib/format.js';
import { Avatar } from '../ui/Media.jsx';
import { Segmented } from '../ui/Tabs.jsx';

export function BrandMark({ to = '/' }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2" aria-label="Spare Plate home">
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-moss to-moss-2 text-white shadow-hairline">
        <Sprout size={17} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="text-[16px] font-extrabold tracking-[-0.02em] text-moss">Spare Plate</span>
    </Link>
  );
}

const VIEW_OPTIONS = [
  { value: 'donor', label: ROLE_VIEW_LABELS.donor, icon: Store },
  { value: 'receiver', label: ROLE_VIEW_LABELS.receiver, icon: HandHeart },
];

function RoleSwitcher({ compact = false }) {
  const { view, setView, canSwitch } = useView();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!canSwitch) {
    const option = VIEW_OPTIONS.find((o) => o.value === view);
    return (
      <span className="role-pill inline-flex h-8 items-center gap-1.5 rounded-full bg-gradient-to-r from-moss to-moss-2 px-3 text-[12.5px] font-semibold text-white" title="Your account has one role">
        <option.icon size={13} aria-hidden />
        {compact ? option.label.split(' ')[0] : option.label}
      </span>
    );
  }
  return (
    <Segmented
      label="Switch view"
      className="role-switcher"
      options={VIEW_OPTIONS.map((o) => ({ ...o, label: compact ? o.label.split(' ')[0] : o.label }))}
      value={view}
      onChange={(next) => {
        setView(next);
        // Role-specific pages don't exist in the other view; land on the console instead.
        if (['/listings', '/browse'].includes(pathname)) navigate('/console');
      }}
    />
  );
}

function HubStatus() {
  const { user } = useAuth();
  const { view } = useView();
  const { dataUpdatedAt, isError } = useConsole(view);
  return (
    <span
      className="hub-status hidden items-center gap-1.5 rounded-full border border-line bg-alabaster px-2.5 py-1 text-[11.5px] font-semibold text-ink xl:inline-flex"
      title={dataUpdatedAt ? `Last synced ${formatTime(dataUpdatedAt)}` : undefined}
    >
      <span className={cx('size-1.5 rounded-full', isError ? 'bg-terracotta' : 'bg-leaf')} aria-hidden />
      {user.city} hub · {isError ? 'Offline' : 'Live'}
    </span>
  );
}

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

  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="account-trigger flex items-center gap-2 rounded-md p-1 pr-1.5 hover:bg-stone">
        <Avatar src={user.avatarUrl} name={user.organization.name} size={28} />
        <span className="hidden max-w-[180px] truncate text-[13px] font-semibold text-charcoal 2xl:inline">{user.organization.name}</span>
        <ChevronDown size={15} className="text-muted" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            role="menu"
            className="absolute top-full right-0 z-[1001] mt-1.5 w-64 rounded-lg border border-line bg-alabaster p-1.5 shadow-lift"
          >
            <div className="mb-1 border-b border-line-soft px-2.5 pt-1.5 pb-2.5">
              <p className="truncate text-[13px] font-semibold">{user.organization.name}</p>
              <p className="truncate text-[12px] text-muted">
                {labelOf(ALL_ORG_TYPES, user.organization.type)} · {user.city}
              </p>
            </div>
            <Link to="/account" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] hover:bg-stone">
              <UserRound size={15} aria-hidden /> Account settings
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-stone"
            >
              <LogOut size={15} aria-hidden /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function useNavItems() {
  const { user } = useAuth();
  const { view } = useView();
  const { data } = useConsole(view, { enabled: Boolean(user) });
  if (!user) return [{ to: '/browse', label: 'Surplus feed' }];
  if (view === 'donor') {
    return [
      { to: '/console', label: 'Console' },
      { to: '/listings', label: 'My batches' },
      { to: '/requests', label: 'Claims', badge: data?.view === 'donor' ? data.metrics.awaitingYou : 0 },
    ];
  }
  return [
    { to: '/console', label: 'Console' },
    { to: '/browse', label: 'Surplus feed' },
    { to: '/requests', label: 'Claims', badge: data?.view === 'receiver' ? data.metrics.awaitingDonor : 0, quiet: true },
  ];
}

function NavItem({ item, onClick, mobile }) {
  return (
    <NavLink
      to={item.to}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          'relative inline-flex items-center gap-1.5 font-semibold transition-colors',
          mobile ? 'border-b border-line-soft py-3 text-[14px]' : 'h-14 px-2.5 text-[13px]',
          isActive ? 'text-charcoal' : 'text-muted hover:text-charcoal',
        )
      }
    >
      {({ isActive }) => (
        <>
          {item.label}
          {item.badge > 0 && (
            <span className={cx('mono min-w-[18px] rounded-full px-1 text-center text-[10.5px] leading-[18px] font-semibold', item.quiet ? 'bg-stone text-ink' : 'bg-terracotta text-white')}>
              {item.badge}
            </span>
          )}
          {isActive && !mobile && (
            <motion.span layoutId="nav-indicator" transition={{ duration: 0.2, ease: 'easeOut' }} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-moss to-moss-2" />
          )}
        </>
      )}
    </NavLink>
  );
}

export function CommandBar() {
  const { user } = useAuth();
  const { isDonorView } = useView();
  const drawers = useDrawers();
  const items = useNavItems();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);
  // Donors see claims waiting for them in the browser tab title.
  useTitleBadge(user && isDonorView ? items.find((i) => i.to === '/requests')?.badge : 0);

  return (
    <header className="command-bar sticky top-0 z-[1000] border-b border-line bg-alabaster/95 backdrop-blur-[2px]">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-4 lg:gap-4 lg:px-6">
        <BrandMark to={user ? '/console' : '/'} />
        {user && (
          <>
            <span className="hidden h-6 w-px bg-line md:block" aria-hidden />
            <div className="hidden md:block">
              <RoleSwitcher />
            </div>
            <HubStatus />
          </>
        )}

        <nav className="ml-2 hidden items-center lg:flex" aria-label="Main">
          {items.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              {isDonorView && (
                <button type="button" onClick={() => drawers.openListing()} className="btn btn-primary list-surplus hidden sm:inline-flex">
                  <Plus size={15} aria-hidden /> List Surplus Food
                </button>
              )}
              <div className="hidden lg:block">
                <AccountMenu />
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-1 sm:flex">
              <Link to="/login" className="btn btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Join Spare Plate
              </Link>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="grid size-9 place-items-center rounded-md text-charcoal hover:bg-stone lg:hidden"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-label="Main"
            className="mobile-nav overflow-hidden border-t border-line bg-alabaster lg:hidden"
          >
            <div className="flex flex-col px-4 pt-2 pb-4">
              {user && (
                <div className="mb-2 md:hidden">
                  <RoleSwitcher compact />
                </div>
              )}
              {items.map((item) => (
                <NavItem key={item.to} item={item} mobile />
              ))}
              {user ? (
                <>
                  <NavItem item={{ to: '/account', label: 'Account settings' }} mobile />
                  <SignOutLink />
                </>
              ) : (
                <>
                  <NavItem item={{ to: '/login', label: 'Sign in' }} mobile />
                  <NavItem item={{ to: '/register', label: 'Join Spare Plate' }} mobile />
                </>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

function SignOutLink() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={async () => {
        await logout();
        navigate('/');
      }}
      className="py-3 text-left text-[14px] font-semibold text-muted"
    >
      Sign out <span className="font-normal">({user.organization.name})</span>
    </button>
  );
}
