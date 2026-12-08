import { Pencil, Plus, Repeat, Store } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMyListings } from '../api/hooks.js';
import { Page } from '../components/layout/AppLayout.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Countdown } from '../components/ui/Countdown.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { StorageTag } from '../components/ui/FoodMarks.jsx';
import { Thumb } from '../components/ui/Media.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Badge, BatchStatus } from '../components/ui/Status.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { useDrawers } from '../context/DrawerContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNow } from '../hooks/useNow.js';
import { formatBatchNo } from '../lib/constants.js';
import { cx } from '../lib/cx.js';
import { formatDayTime, formatKg } from '../lib/format.js';

const TABS = [
  { value: 'live', label: 'Live', statuses: ['open', 'reserved'] },
  { value: 'completed', label: 'Completed', statuses: ['completed'] },
  { value: 'expired', label: 'Expired', statuses: ['expired'] },
  { value: 'withdrawn', label: 'Withdrawn', statuses: ['withdrawn'] },
  { value: 'all', label: 'All', statuses: [] },
];

const EMPTY = {
  live: ['No live batches', 'List surplus as soon as service ends so NGOs have time to dispatch a van.'],
  completed: ['Nothing completed yet', 'Batches move here once everything claimed has been collected.'],
  expired: ['Nothing expired', 'Batches that pass their expiry without a pickup are kept here.'],
  withdrawn: ['Nothing withdrawn', 'Batches you take down are kept here for your records.'],
  all: ['You have not listed any food yet', 'Your first batch takes about a minute.'],
};

const GRID = 'md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_72px] md:items-center md:gap-4';

export default function MyListings() {
  useDocumentTitle('My batches');
  const now = useNow();
  const drawers = useDrawers();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab')) ?? TABS[0];
  const { data, isPending, isFetching, error, refetch } = useMyListings({ status: tab.statuses.join(',') });
  const counts = data?.counts ?? {};
  const countFor = (t) => t.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0);
  const [emptyTitle, emptyBody] = EMPTY[tab.value];

  return (
    <Page>
      <PageHeader
        title="My batches"
        description="Everything your kitchen has listed, with what is still available and who has claimed it."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => drawers.openListing()}>
            List Surplus Food
          </Button>
        }
      />
      <Tabs label="Batch status" value={tab.value} onChange={(v) => setParams(v === 'live' ? {} : { tab: v }, { replace: true })} items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === 'all' ? 0 : countFor(t) }))} className="mb-4" />

      {isPending ? (
        <LoadingRows rows={5} className="panel" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Store}
          title={emptyTitle}
          action={['live', 'all'].includes(tab.value) && <Button variant="primary" icon={Plus} onClick={() => drawers.openListing()}>List Surplus Food</Button>}
        >
          {emptyBody}
        </EmptyState>
      ) : (
        <div role="table" aria-label="My batches" className={cx('batches-table panel overflow-hidden transition-opacity', isFetching && 'opacity-70')}>
          <div role="row" className={cx('hidden border-b border-line bg-stone/60 px-4 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase', GRID)}>
            <span role="columnheader">Batch</span>
            <span role="columnheader">Weight left</span>
            <span role="columnheader">Expiry</span>
            <span role="columnheader">Claims</span>
            <span role="columnheader">Status</span>
            <span role="columnheader" className="sr-only">
              Actions
            </span>
          </div>
          {data.items.map((l) => {
            const live = ['open', 'reserved'].includes(l.status);
            const used = l.weightKg - l.remainingKg;
            return (
              <div role="row" key={l.id} data-batch={l.batchNo} className={cx('batch-row flex flex-col gap-2 border-b border-line-soft px-4 py-3 last:border-b-0', GRID)}>
                <div role="cell" className="flex min-w-0 items-center gap-3">
                  <Thumb src={l.imageUrl} category={l.category} width={44} />
                  <div className="min-w-0">
                    <p className="mono text-[11px] text-muted">{formatBatchNo(l.batchNo)}</p>
                    <Link to={`/food/${l.id}`} className="line-clamp-1 text-[13.5px] font-semibold hover:text-moss-2">
                      {l.title}
                    </Link>
                    <StorageTag storage={l.storage} />
                  </div>
                </div>
                <div role="cell" className="flex items-center justify-between gap-3 md:block">
                  <span className="text-[11.5px] text-muted md:hidden">Weight left</span>
                  <div className="w-32 md:w-auto">
                    <p className="mono text-[12.5px]">
                      <span className="font-semibold">{formatKg(l.remainingKg)}</span> / {formatKg(l.weightKg)}
                    </p>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-moss-soft">
                      <span className="block h-full bg-moss" style={{ width: `${(used / l.weightKg) * 100}%` }} />
                    </span>
                  </div>
                </div>
                <div role="cell" className="flex items-center justify-between gap-3 md:block">
                  <span className="text-[11.5px] text-muted md:hidden">Expiry</span>
                  {l.status === 'open' ? <Countdown to={l.expiresAt} /> : <span className="mono text-[12px] text-ink">{formatDayTime(l.expiresAt, now)}</span>}
                </div>
                <div role="cell" className="flex items-center justify-between gap-3 md:block">
                  <span className="text-[11.5px] text-muted md:hidden">Claims</span>
                  <span className="flex flex-wrap justify-end gap-1 md:justify-start">
                    {l.pendingClaims > 0 && <Badge tone="amber">{l.pendingClaims} awaiting you</Badge>}
                    {l.scheduledPickups > 0 && <Badge tone="moss">{l.scheduledPickups} scheduled</Badge>}
                    {!l.pendingClaims && !l.scheduledPickups && <span className="text-faint">—</span>}
                  </span>
                </div>
                <div role="cell" className="flex items-center justify-between gap-3 md:block">
                  <span className="text-[11.5px] text-muted md:hidden">Status</span>
                  <BatchStatus status={l.status} />
                </div>
                <div role="cell" className="flex justify-end">
                  {live ? (
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => drawers.openListing({ listing: l })} aria-label={`Edit ${l.title}`}>
                      Edit
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={Repeat} onClick={() => drawers.openListing({ template: l })} aria-label={`List ${l.title} again`}>
                      Again
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}
