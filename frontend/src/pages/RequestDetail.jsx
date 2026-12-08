import { Link, useParams } from 'react-router-dom';
import { ALL_ORG_TYPES, labelOf } from '../lib/constants.js';
import { useReservation } from '../api/hooks.js';
import { PageLoader } from '../components/layout/AppLayout.jsx';
import { PickupCode } from '../components/requests/PickupCode.jsx';
import { RequestActions } from '../components/requests/RequestActions.jsx';
import { Timeline } from '../components/requests/Timeline.jsx';
import { DirectionsLink } from '../components/ui/DirectionsLink.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader, Section } from '../components/ui/PageHeader.jsx';
import { ReservationStatus } from '../components/ui/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNow } from '../hooks/useNow.js';
import { formatDayTime, formatQuantity, formatWindow } from '../lib/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const now = useNow();
  const { data, isPending, error, refetch } = useReservation(id);
  const role = user.role;
  useDocumentTitle(data ? `Request · ${data.reservation.listing.title}` : 'Request');
  const back = { to: '/requests', label: role === 'donor' ? 'Requests' : 'My requests' };

  if (isPending) return <PageLoader />;
  if (error) {
    return (
      <div className="container page">
        <PageHeader title="Request unavailable" back={back} />
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }

  const r = data.reservation;
  const { listing } = r;
  const counterpart = role === 'donor' ? r.receiver : r.donor;
  const isOpen = ['pending', 'accepted'].includes(r.status);
  const partial = r.status !== 'pending' && r.quantity < r.requestedQuantity;

  return (
    <div className="container page">
      <PageHeader
        back={back}
        eyebrow={role === 'donor' ? `Request from ${counterpart?.organization?.name}` : `Request to ${counterpart?.organization?.name}`}
        title={listing.title}
        actions={<ReservationStatus status={r.status} />}
      />

      <div className="detail-layout">
        <div className="detail-main">
          {role === 'receiver' && r.status === 'accepted' && <PickupCode code={r.pickupCode} />}

          {isOpen && (
            <div className="action-panel">
              <p className="action-panel__text">
                {role === 'donor'
                  ? r.status === 'pending'
                    ? 'Accept to reserve this quantity and share your contact number, or decline with a reason.'
                    : 'When the receiver arrives, ask for their 4-digit code and enter it to confirm the handover.'
                  : r.status === 'pending'
                    ? 'The donor has not responded yet. You can cancel if your plans change.'
                    : 'Please cancel as early as possible if you cannot make it, so the food can go to someone else.'}
              </p>
              <RequestActions reservation={r} role={role} />
            </div>
          )}

          <dl className="facts">
            <div>
              <dt>Quantity</dt>
              <dd>
                {formatQuantity(r.status === 'pending' ? r.requestedQuantity : r.quantity, listing.unit)}
                {partial && <span className="muted"> (requested {r.requestedQuantity})</span>}
              </dd>
            </div>
            <div>
              <dt>Food</dt>
              <dd className="cell-stack">
                <DietMark type={listing.dietType} withLabel />
                <Link to={`/food/${listing.id}`} className="subtle-link small">
                  View listing
                </Link>
              </dd>
            </div>
            <div>
              <dt>{r.status === 'collected' ? 'Collected' : 'Planned pickup'}</dt>
              <dd>{formatDayTime(r.collectedAt ?? r.pickupEta, now)}</dd>
            </div>
            <div>
              <dt>Pickup window</dt>
              <dd>{formatWindow(listing.pickupStart, listing.pickupEnd, now)}</dd>
            </div>
            <div>
              <dt>Pickup point</dt>
              <dd>
                {listing.pickup.address}
                <br />
                {[listing.pickup.area, listing.pickup.city].filter(Boolean).join(', ')}
                {listing.pickup.instructions && <span className="block muted small">{listing.pickup.instructions}</span>}
                {role === 'receiver' && (
                  <span className="block">
                    <DirectionsLink pickup={listing.pickup} />
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{role === 'donor' ? 'Receiver' : 'Donor'}</dt>
              <dd>
                {counterpart?.organization?.name}
                <span className="block muted small">
                  {labelOf(ALL_ORG_TYPES, counterpart?.organization?.type)} · {counterpart?.name}
                </span>
                {counterpart?.phone ? (
                  <a href={`tel:${counterpart.phone.replace(/\s/g, '')}`} className="subtle-link">
                    {counterpart.phone}
                  </a>
                ) : (
                  <span className="block muted small">Phone number is shared once the request is accepted.</span>
                )}
              </dd>
            </div>
            {r.note && (
              <div>
                <dt>Note from receiver</dt>
                <dd>“{r.note}”</dd>
              </div>
            )}
            {r.decisionNote && !isOpen && (
              <div>
                <dt>Reason</dt>
                <dd>{r.decisionNote}</dd>
              </div>
            )}
          </dl>
        </div>

        <aside className="detail-aside">
          <Section title="Progress">
            <Timeline reservation={r} role={role} />
          </Section>
        </aside>
      </div>
    </div>
  );
}
