import { Ban, Inbox, Pencil, Repeat, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FOOD_CATEGORIES, labelOf } from '../lib/constants.js';
import { useListing, useRequestFood, useWithdrawListing } from '../api/hooks.js';
import { PageLoader } from '../components/layout/AppLayout.jsx';
import { PickupCode } from '../components/requests/PickupCode.jsx';
import { RequestActions } from '../components/requests/RequestActions.jsx';
import { RequestItem } from '../components/requests/RequestItem.jsx';
import { Timeline } from '../components/requests/Timeline.jsx';
import { Button, ButtonLink } from '../components/ui/Button.jsx';
import { Deadline } from '../components/ui/Deadline.jsx';
import { DirectionsLink } from '../components/ui/DirectionsLink.jsx';
import { EmptyState, ErrorState } from '../components/ui/Feedback.jsx';
import { Field, FormError, FormField } from '../components/ui/Field.jsx';
import { DietMark, StorageNote } from '../components/ui/FoodMarks.jsx';
import { PageHeader, Section } from '../components/ui/PageHeader.jsx';
import { ListingStatus, ReservationStatus } from '../components/ui/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { useNow } from '../hooks/useNow.js';
import {
  formatDayTime,
  formatQuantity,
  formatRelative,
  formatTime,
  formatUnit,
  formatWindow,
  pickupSlots,
} from '../lib/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

// Requests needing attention first: pending, then scheduled, then closed.
const STATUS_RANK = { pending: 0, accepted: 1 };

const sumBy = (list, status) => list.filter((r) => r.status === status).reduce((s, r) => s + r.quantity, 0);

function QuantityBar({ listing, reservations }) {
  const collected = sumBy(reservations, 'collected');
  const scheduled = sumBy(reservations, 'accepted');
  const pct = (n) => `${(n / listing.quantity) * 100}%`;
  return (
    <div className="qty-breakdown">
      <div className="qty-bar" aria-hidden>
        <span className="qty-bar__collected" style={{ width: pct(collected) }} />
        <span className="qty-bar__scheduled" style={{ width: pct(scheduled) }} />
      </div>
      <ul className="qty-legend">
        <li>
          <span className="swatch swatch--collected" /> Collected <strong>{collected}</strong>
        </li>
        <li>
          <span className="swatch swatch--scheduled" /> Scheduled <strong>{scheduled}</strong>
        </li>
        <li>
          <span className="swatch" /> Available <strong>{listing.quantityRemaining}</strong>
        </li>
      </ul>
    </div>
  );
}

function OwnerPanel({ listing, reservations }) {
  const toast = useToast();
  const withdraw = useWithdrawListing();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const editable = ['open', 'reserved'].includes(listing.status);
  const waiting = reservations.filter((r) => r.status === 'pending').length;

  return (
    <div className="side-panel">
      <div className="side-panel__row">
        <h2 className="side-panel__title">Your listing</h2>
        <ListingStatus status={listing.status} />
      </div>
      <p className="side-panel__figure">
        {formatQuantity(listing.quantityRemaining, listing.unit)} <span className="muted">of {listing.quantity} still available</span>
      </p>
      <QuantityBar listing={listing} reservations={reservations} />
      {waiting > 0 && (
        <p className="notice notice--amber">
          {waiting === 1 ? '1 request is' : `${waiting} requests are`} waiting for your response.
        </p>
      )}
      {listing.status === 'withdrawn' && listing.withdrawnReason && (
        <p className="notice">Withdrawn: {listing.withdrawnReason}</p>
      )}
      {!editable && (
        <div className="stack-sm">
          <p className="small muted">Have the same surplus again? Copy this listing with new pickup times.</p>
          <ButtonLink to={`/listings/new?from=${listing.id}`} icon={Repeat}>
            List again
          </ButtonLink>
        </div>
      )}

      {editable &&
        (confirming ? (
          <form
            className="stack-sm"
            onSubmit={(e) => {
              e.preventDefault();
              withdraw.mutate(
                { id: listing.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success('Listing withdrawn. Open requests were closed.');
                    setConfirming(false);
                  },
                  onError: (err) => toast.error(err.message),
                },
              );
            }}
          >
            <p className="small">
              Withdrawing closes all pending requests and cancels scheduled pickups. Receivers will see your reason.
            </p>
            <input
              className="input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason, e.g. used for staff meals"
              maxLength={300}
              aria-label="Reason for withdrawing"
              autoFocus
            />
            <div className="action-row">
              <Button type="submit" variant="danger" loading={withdraw.isPending}>
                Withdraw listing
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </form>
        ) : (
          <div className="action-row">
            <ButtonLink to={`/listings/${listing.id}/edit`} icon={Pencil}>
              Edit
            </ButtonLink>
            <Button variant="ghost" icon={Ban} onClick={() => setConfirming(true)}>
              Withdraw
            </Button>
          </div>
        ))}
    </div>
  );
}

function RequestForm({ listing }) {
  const now = useNow();
  const toast = useToast();
  const requestFood = useRequestFood();
  const slots = pickupSlots(listing.pickupStart, listing.pickupEnd, now);
  const form = useForm({
    quantity: String(listing.quantityRemaining),
    pickupEta: slots[0]?.toISOString() ?? '',
    note: '',
  });
  const [formError, setFormError] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    setFormError(null);
    requestFood.mutate(
      { listingId: listing.id, ...form.values, quantity: Number(form.values.quantity) },
      {
        onSuccess: () => toast.success('Request sent. You will see the pickup code here once it is accepted.'),
        onError: (err) => {
          if (!form.applyApiError(err)) setFormError(err.message);
        },
      },
    );
  };

  if (!slots.length) {
    return <p className="notice">The pickup window has closed.</p>;
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <FormError message={formError} />
      <FormField
        form={form}
        name="quantity"
        label="Quantity you need"
        type="number"
        min={1}
        max={listing.quantityRemaining}
        inputMode="numeric"
        suffix={formatUnit(listing.unit, Number(form.values.quantity))}
        hint={`Up to ${formatQuantity(listing.quantityRemaining, listing.unit)}`}
      />
      <Field label="When will you collect?" htmlFor="pickupEta" error={form.error('pickupEta')}>
        <select className="select" {...form.bind('pickupEta')}>
          {slots.map((slot) => (
            <option key={slot.toISOString()} value={slot.toISOString()}>
              {formatDayTime(slot, now)}
            </option>
          ))}
        </select>
      </Field>
      <FormField
        form={form}
        name="note"
        label="Note for the donor"
        as="textarea"
        rows={3}
        optional
        maxLength={500}
        placeholder="Who is this for? e.g. Dinner for 40 residents at our shelter"
      />
      <Button type="submit" variant="primary" icon={Send} block loading={requestFood.isPending}>
        Send request
      </Button>
    </form>
  );
}

function RequestPanel({ listing, myReservation }) {
  const { user } = useAuth();
  const location = useLocation();
  const now = useNow();
  const available =
    listing.status === 'open' && new Date(listing.pickupEnd).getTime() > now && listing.quantityRemaining > 0;
  const active = myReservation && ['pending', 'accepted', 'collected'].includes(myReservation.status);

  if (!user) {
    return (
      <div className="side-panel">
        <h2 className="side-panel__title">Request this food</h2>
        <p className="small">
          Sign in with a receiver account to request food. The pickup address is shown to signed-in members; the donor’s
          phone number is shared once your request is accepted.
        </p>
        <div className="stack-sm">
          <ButtonLink to="/login" state={{ from: location.pathname }} variant="primary" block>
            Sign in to request
          </ButtonLink>
          <ButtonLink to="/register?role=receiver" block>
            Register as a receiver
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (user.role === 'donor') {
    return (
      <div className="side-panel">
        <h2 className="side-panel__title">Donor account</h2>
        <p className="small">Donor accounts list surplus food. To collect food, register a separate receiver account.</p>
      </div>
    );
  }

  if (active) {
    return (
      <div className="side-panel">
        <div className="side-panel__row">
          <h2 className="side-panel__title">Your request</h2>
          <ReservationStatus status={myReservation.status} />
        </div>
        <p className="side-panel__figure">{formatQuantity(myReservation.quantity, listing.unit)}</p>
        {myReservation.status === 'accepted' && <PickupCode code={myReservation.pickupCode} />}
        <Timeline reservation={myReservation} role="receiver" />
        <div className="action-row">
          <ButtonLink to={`/requests/${myReservation.id}`} size="sm">
            Request details
          </ButtonLink>
          <RequestActions reservation={myReservation} role="receiver" />
        </div>
      </div>
    );
  }

  return (
    <div className="side-panel">
      <h2 className="side-panel__title">Request this food</h2>
      {myReservation && (
        <p className="notice">
          Your earlier request was {myReservation.status === 'declined' ? 'declined' : myReservation.status}
          {myReservation.decisionNote ? `: ${myReservation.decisionNote}` : '.'}
        </p>
      )}
      {available ? (
        <RequestForm listing={listing} />
      ) : (
        <p className="notice">
          {listing.status === 'withdrawn'
            ? 'The donor withdrew this listing.'
            : listing.status === 'open'
              ? 'The pickup window for this listing has closed.'
              : 'Everything on this listing has been reserved or collected.'}{' '}
          <Link to="/browse">See other available food</Link>
        </p>
      )}
    </div>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const now = useNow();
  const { data, isPending, error, refetch } = useListing(id);
  useDocumentTitle(data?.listing.title ?? 'Listing');

  if (isPending) return <PageLoader />;
  if (error) {
    return (
      <div className="container page">
        <PageHeader title="Listing unavailable" back={{ to: '/browse', label: 'Available food' }} />
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }

  const { listing, reservations = [], myReservation } = data;
  const isOwner = Boolean(user) && listing.donor?.id === user.id;
  // Owners see their own number; a receiver sees it once their request is accepted (the API only sends it then).
  const contactPhone = listing.pickup.contactPhone ?? myReservation?.listing?.pickup?.contactPhone;
  const live = ['open', 'reserved'].includes(listing.status);
  const location = [listing.pickup.area, listing.pickup.city].filter(Boolean).join(', ');
  const ordered = [...reservations].sort((a, b) => (STATUS_RANK[a.status] ?? 2) - (STATUS_RANK[b.status] ?? 2));

  return (
    <div className="container page">
      <PageHeader
        back={isOwner ? { to: '/listings', label: 'My listings' } : { to: '/browse', label: 'Available food' }}
        title={listing.title}
        description={
          <>
            {listing.donor?.organization?.name} · {location} · listed {formatRelative(listing.createdAt, now)}
          </>
        }
      />

      <div className="detail-layout">
        <div className="detail-main">
          <div className="tag-row">
            <DietMark type={listing.dietType} withLabel />
            <span className="tag">{labelOf(FOOD_CATEGORIES, listing.category)}</span>
            <StorageNote storage={listing.storage} />
            {!isOwner && listing.status !== 'open' && <ListingStatus status={listing.status} />}
          </div>

          {listing.description && <p className="detail-description">{listing.description}</p>}

          <dl className="facts">
            <div>
              <dt>Available</dt>
              <dd>
                {formatQuantity(listing.quantityRemaining, listing.unit)}
                {listing.quantityRemaining < listing.quantity && <span className="muted"> of {listing.quantity}</span>}
              </dd>
            </div>
            <div>
              <dt>Pickup window</dt>
              <dd>
                {formatWindow(listing.pickupStart, listing.pickupEnd, now)}
                {live && (
                  <div>
                    {new Date(listing.pickupStart).getTime() > now ? (
                      <span className="muted small">Opens at {formatTime(listing.pickupStart)}</span>
                    ) : (
                      <Deadline end={listing.pickupEnd} />
                    )}
                  </div>
                )}
              </dd>
            </div>
            <div>
              <dt>Best before</dt>
              <dd>{formatDayTime(listing.expiresAt, now)}</dd>
            </div>
            {listing.preparedAt && (
              <div>
                <dt>Prepared</dt>
                <dd>{formatDayTime(listing.preparedAt, now)}</dd>
              </div>
            )}
            <div>
              <dt>Pickup point</dt>
              <dd>
                {listing.pickup.address ? (
                  <>
                    {listing.pickup.address}
                    <br />
                    {location}
                    {!isOwner && (
                      <span className="block">
                        <DirectionsLink pickup={listing.pickup} />
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {location}
                    <br />
                    <span className="muted small">Sign in to see the full address.</span>
                  </>
                )}
              </dd>
            </div>
            {listing.pickup.instructions && (
              <div>
                <dt>Instructions</dt>
                <dd>{listing.pickup.instructions}</dd>
              </div>
            )}
            <div>
              <dt>Allergens</dt>
              <dd>{listing.allergens.length ? listing.allergens.join(', ') : <span className="muted">None declared</span>}</dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {contactPhone ? (
                  <a href={`tel:${contactPhone.replace(/\s/g, '')}`} className="subtle-link">
                    {contactPhone}
                  </a>
                ) : (
                  <span className="muted">Shared with the receiver once a request is accepted</span>
                )}
              </dd>
            </div>
          </dl>

          {isOwner && (
            <Section title="Requests for this listing" count={reservations.length}>
              {reservations.length ? (
                <ul className="request-list">
                  {ordered.map((r) => (
                    <RequestItem key={r.id} reservation={r} role="donor" showListing={false} showStatus />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={Inbox} title="No requests yet" compact>
                  Receivers nearby can see this listing now. Requests will appear here.
                </EmptyState>
              )}
            </Section>
          )}
        </div>

        <aside className="detail-aside">
          {isOwner ? (
            <OwnerPanel listing={listing} reservations={reservations} />
          ) : (
            <RequestPanel listing={listing} myReservation={myReservation} />
          )}
        </aside>
      </div>
    </div>
  );
}
