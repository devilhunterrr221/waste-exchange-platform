import { AnimatePresence } from 'framer-motion';
import { Clock3, Inbox, List, Map, Plus, Scale, SearchX, Soup, Truck, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useConsole, useFeed, useMyListings } from '../api/hooks.js';
import { AssignmentsTable } from '../components/console/AssignmentsTable.jsx';
import { CollectionsTable } from '../components/console/CollectionsTable.jsx';
import { DispatchMap } from '../components/console/DispatchMap.jsx';
import { FeedFilters } from '../components/console/FeedFilters.jsx';
import { BatchRow, FeedRow } from '../components/console/FeedRow.jsx';
import { MetricsStrip } from '../components/console/MetricsStrip.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDrawers } from '../context/DrawerContext.jsx';
import { useView } from '../context/ViewContext.jsx';
import { useDebounced } from '../hooks/useDebounced.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { FEED_GROUPS, URGENT_HOURS, formatBatchNo } from '../lib/constants.js';
import { HOUR, formatKg } from '../lib/format.js';

function useFeedFilters() {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [urgent, setUrgent] = useState(false);
  return { search, setSearch, group, setGroup, urgent, setUrgent, q: useDebounced(search.trim()) };
}

/** Same filters as the server applies, for the donor's own (already loaded) batches. */
function matchesLocally(listing, { q, group, urgent }) {
  if (q) {
    const needle = q.toLowerCase().replace(/^#?sp-?/, '');
    const haystack = `${listing.title} ${listing.description} ${listing.batchNo}`.toLowerCase();
    if (!haystack.includes(needle)) return false;
  }
  if (group) {
    const { match } = FEED_GROUPS.find((g) => g.value === group);
    if (!Object.entries(match).some(([field, values]) => values.includes(listing[field]))) return false;
  }
  if (urgent && new Date(listing.expiresAt).getTime() - Date.now() > URGENT_HOURS * HOUR) return false;
  return true;
}

function scrollRowIntoView(batchNo) {
  document.querySelector(`[data-batch="${batchNo}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function FeedPane({ title, subtitle, filters, children, isPending, error, refetch, isEmpty, empty }) {
  return (
    <aside id="feed" className="feed-pane flex min-h-0 flex-col border-line bg-alabaster lg:h-full lg:border-r">
      <div className="border-b border-line px-4 pt-4 pb-3">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h1 className="text-[15px] font-bold text-charcoal">{title}</h1>
          <span className="mono text-[11.5px] text-muted">{subtitle}</span>
        </div>
        <FeedFilters {...filters} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isPending ? <LoadingRows rows={6} /> : error ? <ErrorState error={error} onRetry={refetch} className="m-4" /> : isEmpty ? empty : <ul>{children}</ul>}
      </div>
    </aside>
  );
}

function NgoFeed({ user, selected, onSelect, filters }) {
  const drawers = useDrawers();
  const { data, isPending, error, refetch } = useFeed({
    city: user.city,
    q: filters.q,
    group: filters.group,
    urgent: filters.urgent ? 'true' : '',
    sort: 'expiring',
    limit: 60,
  });
  const anyFilter = filters.q || filters.group || filters.urgent;
  return (
    <FeedPane
      title="Urgent Surplus Feed"
      subtitle={data ? `${data.total} live in ${user.city}` : ''}
      filters={{ search: filters.search, onSearch: filters.setSearch, group: filters.group, onGroup: filters.setGroup, urgent: filters.urgent, onUrgent: filters.setUrgent }}
      isPending={isPending}
      error={error}
      refetch={refetch}
      isEmpty={data?.items.length === 0}
      empty={
        <EmptyState icon={anyFilter ? SearchX : Inbox} title={anyFilter ? 'No batches match these filters' : `Nothing to rescue in ${user.city} right now`} compact>
          {anyFilter ? 'Try another storage type or clear the search.' : 'New surplus usually appears after lunch and dinner service.'}
        </EmptyState>
      }
    >
      <AnimatePresence initial={false}>
        {data?.items.map((l) => (
          <FeedRow key={l.id} listing={l} selected={selected === l.id} onSelect={onSelect} onClaim={drawers.openClaim} />
        ))}
      </AnimatePresence>
    </FeedPane>
  );
}

function DonorFeed({ selected, onSelect, filters }) {
  const drawers = useDrawers();
  const { data, isPending, error, refetch } = useMyListings({ status: 'open,reserved', limit: 100 });
  const items = useMemo(
    () =>
      (data?.items ?? [])
        .filter((l) => matchesLocally(l, filters))
        .sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt)),
    [data, filters],
  );
  const anyFilter = filters.q || filters.group || filters.urgent;
  return (
    <FeedPane
      title="Your Live Batches"
      subtitle={data ? `${items.length} of ${data.items.length}` : ''}
      filters={{ search: filters.search, onSearch: filters.setSearch, group: filters.group, onGroup: filters.setGroup, urgent: filters.urgent, onUrgent: filters.setUrgent }}
      isPending={isPending}
      error={error}
      refetch={refetch}
      isEmpty={items.length === 0}
      empty={
        <EmptyState
          icon={anyFilter ? SearchX : Inbox}
          title={anyFilter ? 'No batches match these filters' : 'No live batches'}
          compact
          action={
            !anyFilter && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => drawers.openListing()}>
                <Plus size={14} aria-hidden /> List Surplus Food
              </button>
            )
          }
        >
          {anyFilter ? 'Try another storage type or clear the search.' : 'List surplus as soon as service ends so NGOs have time to dispatch a van.'}
        </EmptyState>
      }
    >
      <AnimatePresence initial={false}>
        {items.map((l) => (
          <BatchRow key={l.id} listing={l} selected={selected === l.id} onSelect={onSelect} onEdit={(listing) => drawers.openListing({ listing })} />
        ))}
      </AnimatePresence>
    </FeedPane>
  );
}

function MobileActionBar({ isNgo, data }) {
  const drawers = useDrawers();
  const urgentPick = isNgo ? data?.map.pickups.filter((p) => p.status === 'open').sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt))[0] : null;
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <nav aria-label="Dispatch shortcuts" className="mobile-actions fixed inset-x-0 bottom-0 z-[900] border-t border-line bg-alabaster/95 px-3 py-2 backdrop-blur-[2px] lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-1.5">
        {[
          { id: 'feed', label: 'Feed', icon: List },
          { id: 'dispatch-map', label: 'Map', icon: Map },
          { id: isNgo ? 'fleet' : 'collections', label: isNgo ? 'Fleet' : 'Claims', icon: Truck },
        ].map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => jump(id)} className="flex flex-1 flex-col items-center gap-0.5 rounded-md py-1 text-[11px] font-semibold text-ink hover:bg-stone">
            <Icon size={17} aria-hidden />
            {label}
          </button>
        ))}
        {isNgo ? (
          <button type="button" disabled={!urgentPick} onClick={() => drawers.openClaim(urgentPick.id)} className="btn btn-primary h-11 flex-[1.6] flex-col gap-0 leading-tight">
            <span className="flex items-center gap-1">
              <Zap size={14} aria-hidden /> Claim most urgent
            </span>
            {urgentPick && <span className="mono text-[10.5px] font-medium opacity-80">{formatBatchNo(urgentPick.batchNo)}</span>}
          </button>
        ) : (
          <button type="button" onClick={() => drawers.openListing()} className="btn btn-primary h-11 flex-[1.6]">
            <Plus size={15} aria-hidden /> List surplus
          </button>
        )}
      </div>
    </nav>
  );
}

export default function Console() {
  const { user } = useAuth();
  const { view } = useView();
  const isNgo = view === 'receiver';
  useDocumentTitle(isNgo ? 'NGO Dispatch Hub' : 'Donor View');
  const { data, isPending, error, refetch } = useConsole(view);
  const [selected, setSelected] = useState(null);
  const [expandedCourier, setExpandedCourier] = useState(null);
  const filters = useFeedFilters();
  const drawers = useDrawers();

  useEffect(() => {
    setSelected(null);
    setExpandedCourier(null);
  }, [view]);

  const selectFromMap = (id) => {
    setSelected(id);
    const pin = data?.map.pickups.find((p) => p.id === id);
    if (pin) scrollRowIntoView(pin.batchNo);
  };
  const focusCourier = (id) => {
    setExpandedCourier(id);
    document.querySelector(`#fleet`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const m = data?.metrics;
  const metrics = m
    ? [
        { label: 'Active Pickups', value: m.activePickups, icon: Truck },
        { label: 'En Route Volume', value: m.enRouteKg.toLocaleString('en-IN'), unit: 'kg', icon: Scale },
        { label: 'Expiring Soon', value: m.expiringSoon, unit: '< 2 hrs', icon: Clock3, alert: m.expiringSoon > 0 },
        { label: 'Meals Rescued Today', value: m.mealsRescuedToday.toLocaleString('en-IN'), unit: formatKg(m.kgRescuedToday), icon: Soup },
      ]
    : [];

  return (
    <div className={`console console--${view} mx-auto max-w-[1600px] pb-24 lg:grid lg:h-[calc(100vh-57px)] lg:grid-cols-[35%_65%] lg:pb-0`}>
      {isNgo ? (
        <NgoFeed user={user} selected={selected} onSelect={setSelected} filters={filters} />
      ) : (
        <DonorFeed selected={selected} onSelect={setSelected} filters={filters} />
      )}

      <section className="monitor flex min-w-0 flex-col gap-4 p-4 lg:h-full lg:overflow-y-auto lg:p-5" aria-label={isNgo ? 'Logistics and fleet monitor' : 'Collections monitor'}>
        {isPending ? (
          <LoadingRows rows={4} className="panel" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <MetricsStrip items={metrics} />

            <section id="dispatch-map" className="panel overflow-clip">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <h2 className="text-[13.5px] font-bold text-charcoal">{isNgo ? 'Dispatch Map' : 'Pickups & Incoming Couriers'}</h2>
                <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                  <li className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-terracotta" /> Expiring &lt; 1 h
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-ember" /> &lt; 2 h
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-moss" /> Pickup
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[3px] bg-charcoal" /> NGO drop-off
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-leaf" /> Courier route
                  </li>
                </ul>
              </div>
              <DispatchMap
                className="h-[320px] rounded-none border-0 sm:h-[380px] xl:h-[420px]"
                pickups={data.map.pickups}
                dropoffs={data.map.dropoffs}
                couriers={data.map.couriers}
                selectedBatchId={selected}
                onSelectBatch={selectFromMap}
                onClaim={isNgo ? drawers.openClaim : undefined}
                onSelectCourier={isNgo ? focusCourier : undefined}
                fitKey={view}
              />
            </section>

            {isNgo ? (
              <AssignmentsTable fleet={data.fleet} onAddCourier={drawers.openCourier} expandedId={expandedCourier} onExpand={setExpandedCourier} />
            ) : (
              <CollectionsTable collections={data.collections} />
            )}
          </>
        )}
      </section>

      <MobileActionBar isNgo={isNgo} data={data} />
    </div>
  );
}
