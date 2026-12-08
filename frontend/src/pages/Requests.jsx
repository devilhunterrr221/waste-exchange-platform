import { ClipboardList, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useReservations } from '../api/hooks.js';
import { RequestItem } from '../components/requests/RequestItem.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { ReservationStatus } from '../components/ui/Status.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNow } from '../hooks/useNow.js';
import { cx } from '../lib/cx.js';
import { formatDayTime, formatQuantity, formatRelative } from '../lib/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const tabsFor = (role) => [
  { value: 'pending', label: role === 'donor' ? 'Needs response' : 'Awaiting donor', statuses: ['pending'], actionable: true },
  { value: 'accepted', label: 'Scheduled', statuses: ['accepted'], actionable: true },
  { value: 'collected', label: 'Collected', statuses: ['collected'] },
  { value: 'closed', label: 'Declined & cancelled', statuses: ['declined', 'cancelled', 'expired'] },
];

const EMPTY = {
  donor: {
    pending: 'No requests are waiting for your response.',
    accepted: 'No pickups are scheduled right now.',
    collected: 'Completed handovers will be listed here.',
    closed: 'Declined, cancelled and lapsed requests are kept here.',
  },
  receiver: {
    pending: 'You have no requests waiting on a donor.',
    accepted: 'No pickups scheduled. Accepted requests show here with your pickup code.',
    collected: 'Food you have collected will be listed here.',
    closed: 'Declined, cancelled and lapsed requests are kept here.',
  },
};

function HistoryTable({ items, role }) {
  const now = useNow();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Food</th>
            <th>{role === 'donor' ? 'Receiver' : 'Donor'}</th>
            <th>Quantity</th>
            <th>Pickup</th>
            <th>Status</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const counterpart = role === 'donor' ? r.receiver : r.donor;
            return (
              <tr key={r.id}>
                <td data-label="Food">
                  <Link to={`/requests/${r.id}`} className="table__title">
                    {r.listing?.title}
                  </Link>
                </td>
                <td data-label={role === 'donor' ? 'Receiver' : 'Donor'}>{counterpart?.organization?.name}</td>
                <td data-label="Quantity" className="nowrap-md">
                  {formatQuantity(r.quantity, r.listing?.unit)}
                </td>
                <td data-label="Pickup" className="nowrap-md">
                  {formatDayTime(r.collectedAt ?? r.pickupEta, now)}
                </td>
                <td data-label="Status">
                  <ReservationStatus status={r.status} />
                </td>
                <td data-label="Updated" className="muted nowrap-md">
                  {formatRelative(r.updatedAt, now)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Requests() {
  const { user } = useAuth();
  const role = user.role;
  useDocumentTitle(role === 'donor' ? 'Requests' : 'My requests');
  const tabs = tabsFor(role);
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((t) => t.value === params.get('tab')) ?? tabs[role === 'receiver' ? 1 : 0];
  const { data, isPending, isFetching, error, refetch } = useReservations({ status: tab.statuses.join(',') });

  const counts = data?.counts ?? {};
  const countFor = (t) => t.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0);

  return (
    <div className="container page">
      <PageHeader
        title={role === 'donor' ? 'Requests' : 'My requests'}
        description={
          role === 'donor'
            ? 'Every request for your food, from first ask to handover.'
            : 'Track each request from sent to collected. Pickup codes appear once a donor accepts.'
        }
        actions={
          role === 'receiver' && (
            <ButtonLink to="/browse" icon={Search}>
              Find food
            </ButtonLink>
          )
        }
      />

      <Tabs
        label="Request status"
        value={tab.value}
        onChange={(value) => setParams({ tab: value }, { replace: true })}
        items={tabs.map((t) => ({
          value: t.value,
          label: t.label,
          count: t.actionable ? countFor(t) : 0,
          highlight: role === 'donor' && t.value === 'pending',
        }))}
      />

      {isPending ? (
        <LoadingRows rows={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nothing here"
          action={
            role === 'receiver' &&
            tab.actionable && (
              <ButtonLink to="/browse" variant="primary">
                Browse available food
              </ButtonLink>
            )
          }
        >
          {EMPTY[role][tab.value]}
        </EmptyState>
      ) : tab.actionable ? (
        <ul className={cx('request-list request-list--panel', isFetching && 'is-refreshing')}>
          {data.items.map((r) => (
            <RequestItem key={r.id} reservation={r} role={role} />
          ))}
        </ul>
      ) : (
        <HistoryTable items={data.items} role={role} />
      )}
    </div>
  );
}
