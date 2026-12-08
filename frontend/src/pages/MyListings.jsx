import { Pencil, Plus, Repeat, Store } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { FOOD_CATEGORIES, labelOf } from '../lib/constants.js';
import { useMyListings } from '../api/hooks.js';
import { ButtonLink } from '../components/ui/Button.jsx';
import { Deadline } from '../components/ui/Deadline.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { ListingStatus } from '../components/ui/Status.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { useNow } from '../hooks/useNow.js';
import { cx } from '../lib/cx.js';
import { formatUnit, formatWindow } from '../lib/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const TABS = [
  { value: 'live', label: 'Live', statuses: ['open', 'reserved'] },
  { value: 'completed', label: 'Completed', statuses: ['completed'] },
  { value: 'expired', label: 'Expired', statuses: ['expired'] },
  { value: 'withdrawn', label: 'Withdrawn', statuses: ['withdrawn'] },
  { value: 'all', label: 'All', statuses: [] },
];

const EMPTY_COPY = {
  live: ['No live listings', 'Post surplus food as soon as service ends so receivers have time to plan a pickup.'],
  completed: ['No completed listings yet', 'Listings move here once everything reserved has been collected.'],
  expired: ['Nothing expired', 'Listings that pass their best-before time without a pickup are kept here.'],
  withdrawn: ['Nothing withdrawn', 'Listings you take down are kept here for your records.'],
  all: ['You have not listed any food yet', 'Your first listing takes about a minute.'],
};

function RemainingCell({ listing }) {
  const used = listing.quantity - listing.quantityRemaining;
  return (
    <div className="remaining">
      <span>
        <strong>{listing.quantityRemaining}</strong> / {listing.quantity} {formatUnit(listing.unit, listing.quantity)}
      </span>
      <span className="remaining__bar" aria-hidden>
        <span style={{ width: `${(used / listing.quantity) * 100}%` }} />
      </span>
    </div>
  );
}

export default function MyListings() {
  useDocumentTitle('My listings');
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab')) ?? TABS[0];
  const { data, isPending, isFetching, error, refetch } = useMyListings({ status: tab.statuses.join(',') });

  const counts = data?.counts ?? {};
  const countFor = (t) =>
    t.statuses.length ? t.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0) : Object.values(counts).reduce((a, b) => a + b, 0);

  const [emptyTitle, emptyBody] = EMPTY_COPY[tab.value];

  return (
    <div className="container page">
      <PageHeader
        title="My listings"
        description="Everything you have offered, with what is still available and who has asked for it."
        actions={
          <ButtonLink to="/listings/new" variant="primary" icon={Plus}>
            List surplus food
          </ButtonLink>
        }
      />

      <Tabs
        label="Listing status"
        value={tab.value}
        onChange={(value) => setParams(value === 'live' ? {} : { tab: value }, { replace: true })}
        items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === 'all' ? 0 : countFor(t) }))}
      />

      {isPending ? (
        <LoadingRows rows={5} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Store}
          title={emptyTitle}
          action={
            ['live', 'all'].includes(tab.value) && (
              <ButtonLink to="/listings/new" variant="primary" icon={Plus}>
                List surplus food
              </ButtonLink>
            )
          }
        >
          {emptyBody}
        </EmptyState>
      ) : (
        <div className={cx('table-wrap', isFetching && 'is-refreshing')}>
          <table className="table">
            <thead>
              <tr>
                <th>Food</th>
                <th>Available</th>
                <th>Pickup window</th>
                <th>Requests</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {data.items.map((l) => {
                const live = ['open', 'reserved'].includes(l.status);
                return (
                  <tr key={l.id}>
                    <td data-label="Food">
                      <Link to={`/food/${l.id}`} className="table__title">
                        {l.title}
                      </Link>
                      <span className="table__sub">
                        <DietMark type={l.dietType} /> {labelOf(FOOD_CATEGORIES, l.category)}
                      </span>
                    </td>
                    <td data-label="Available">
                      <RemainingCell listing={l} />
                    </td>
                    <td data-label="Pickup window">
                      <div className="cell-stack">
                        <span className="nowrap-md">{formatWindow(l.pickupStart, l.pickupEnd, now)}</span>
                        {l.status === 'open' && <Deadline end={l.pickupEnd} compact />}
                      </div>
                    </td>
                    <td data-label="Requests">
                      <div className="cell-stack">
                        {l.pendingRequests > 0 && <span className="badge badge--amber">{l.pendingRequests} waiting</span>}
                        {l.scheduledPickups > 0 && <span className="badge badge--blue">{l.scheduledPickups} scheduled</span>}
                        {!l.pendingRequests && !l.scheduledPickups && <span className="muted">—</span>}
                      </div>
                    </td>
                    <td data-label="Status">
                      <ListingStatus status={l.status} />
                    </td>
                    <td className="table__actions">
                      {live ? (
                        <Link to={`/listings/${l.id}/edit`} className="icon-button" aria-label={`Edit ${l.title}`} title="Edit">
                          <Pencil size={16} />
                        </Link>
                      ) : (
                        <Link
                          to={`/listings/new?from=${l.id}`}
                          className="icon-button"
                          aria-label={`List ${l.title} again`}
                          title="List again"
                        >
                          <Repeat size={16} />
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
