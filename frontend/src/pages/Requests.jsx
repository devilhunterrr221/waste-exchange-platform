import { ClipboardList, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useClaims } from '../api/hooks.js';
import { Page } from '../components/layout/AppLayout.jsx';
import { ClaimActions } from '../components/requests/ClaimActions.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { Thumb } from '../components/ui/Media.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { ClaimStatus, TempBadge } from '../components/ui/Status.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { useView } from '../context/ViewContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNow } from '../hooks/useNow.js';
import { formatBatchNo } from '../lib/constants.js';
import { cx } from '../lib/cx.js';
import { formatDayTime, formatKg } from '../lib/format.js';

const tabsFor = (view) => [
  { value: 'pending', label: view === 'donor' ? 'Awaiting you' : 'Awaiting donor', statuses: ['pending'], count: true },
  { value: 'accepted', label: 'Scheduled', statuses: ['accepted'], count: true },
  { value: 'collected', label: 'En route', statuses: ['collected'], count: true },
  { value: 'delivered', label: 'Delivered', statuses: ['delivered'] },
  { value: 'closed', label: 'Declined & cancelled', statuses: ['declined', 'cancelled', 'expired'] },
];

const EMPTY = {
  pending: 'Nothing is waiting on a response.',
  accepted: 'No pickups are scheduled right now.',
  collected: 'No food is on the road right now.',
  delivered: 'Delivered collections will be listed here.',
  closed: 'Declined, cancelled and lapsed claims are kept here.',
};

const GRID = 'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.5fr)] md:items-center md:gap-4';

export default function Requests() {
  const { view } = useView();
  useDocumentTitle('Claims');
  const now = useNow();
  const tabs = tabsFor(view);
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((t) => t.value === params.get('tab')) ?? tabs[view === 'receiver' ? 1 : 0];
  const { data, isPending, isFetching, error, refetch } = useClaims({ status: tab.statuses.join(','), as: view });
  const counts = data?.counts ?? {};

  return (
    <Page>
      <PageHeader
        title="Claims"
        description={view === 'donor' ? 'Every NGO claim on your surplus, from first ask to delivery.' : 'Every batch your hub has claimed, with courier, pickup and delivery status.'}
        actions={
          view === 'receiver' && (
            <ButtonLink to="/browse" icon={Search}>
              Surplus feed
            </ButtonLink>
          )
        }
      />
      <Tabs
        label="Claim status"
        value={tab.value}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        items={tabs.map((t) => ({ value: t.value, label: t.label, count: t.count ? t.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0) : 0, highlight: view === 'donor' && t.value === 'pending' }))}
        className="mb-4"
      />

      {isPending ? (
        <LoadingRows rows={4} className="panel" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nothing here" action={view === 'receiver' && ['pending', 'accepted'].includes(tab.value) && <ButtonLink to="/browse" variant="primary">Find surplus to claim</ButtonLink>}>
          {EMPTY[tab.value]}
        </EmptyState>
      ) : (
        <div role="table" aria-label="Claims" className={cx('claims-table panel overflow-hidden transition-opacity', isFetching && 'opacity-70')}>
          <div role="row" className={cx('hidden border-b border-line bg-stone/60 px-4 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase', GRID)}>
            <span role="columnheader">Batch</span>
            <span role="columnheader">{view === 'donor' ? 'NGO' : 'Donor'}</span>
            <span role="columnheader">Weight</span>
            <span role="columnheader">Courier · pickup</span>
            <span role="columnheader">Temp log</span>
            <span role="columnheader" className="text-right">
              Status
            </span>
          </div>
          {data.items.map((r) => {
            const counterpart = view === 'donor' ? r.receiver : r.donor;
            return (
              <div role="row" key={r.id} className={cx('claim-row flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-b-0', GRID)}>
                <div role="cell" className="flex min-w-0 items-center gap-3">
                  <Thumb src={r.listing?.imageUrl} category={r.listing?.category} width={44} />
                  <div className="min-w-0">
                    <p className="mono text-[11px] text-muted">{formatBatchNo(r.listing?.batchNo)}</p>
                    <Link to={`/requests/${r.id}`} className="claim-title line-clamp-1 text-[13.5px] font-semibold hover:text-moss-2">
                      {r.listing?.title}
                    </Link>
                  </div>
                </div>
                <Cell label={view === 'donor' ? 'NGO' : 'Donor'}>{counterpart?.organization?.name}</Cell>
                <Cell label="Weight">
                  <span className="mono">{formatKg(r.status === 'pending' ? r.requestedKg : r.weightKg)}</span>
                </Cell>
                <Cell label="Courier · pickup">
                  <span className="block truncate">{r.courier?.name ?? <span className="text-faint">No courier yet</span>}</span>
                  <span className="mono block text-[11.5px] text-muted">{formatDayTime(r.deliveredAt ?? r.collectedAt ?? r.pickupEta, now)}</span>
                </Cell>
                <Cell label="Temp log">
                  <TempBadge log={r.tempLogs?.at(-1)} />
                </Cell>
                <div role="cell" className="flex flex-col items-stretch gap-1.5 md:items-end">
                  <span className="self-end">
                    <ClaimStatus status={r.status} />
                  </span>
                  <ClaimActions reservation={r} role={view} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}

function Cell({ label, children }) {
  return (
    <div role="cell" className="flex min-w-0 items-center justify-between gap-3 text-[13px] md:block">
      <span className="text-[11.5px] text-muted md:hidden">{label}</span>
      <div className="min-w-0 text-right md:text-left">{children}</div>
    </div>
  );
}
