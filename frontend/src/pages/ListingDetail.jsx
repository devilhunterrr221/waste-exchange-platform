import { Ban, HandHeart, Inbox, Pencil, Phone, Repeat } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useListing, useWithdrawListing } from '../api/hooks.js';
import { DispatchMap } from '../components/console/DispatchMap.jsx';
import { Page, PageLoader } from '../components/layout/AppLayout.jsx';
import { ClaimActions } from '../components/requests/ClaimActions.jsx';
import { PickupCode } from '../components/requests/PickupCode.jsx';
import { Timeline } from '../components/requests/Timeline.jsx';
import { Button, ButtonLink } from '../components/ui/Button.jsx';
import { Countdown } from '../components/ui/Countdown.jsx';
import { DirectionsLink } from '../components/ui/DirectionsLink.jsx';
import { EmptyState, ErrorState } from '../components/ui/Feedback.jsx';
import { DietTag, StorageTag, categoryLabel } from '../components/ui/FoodMarks.jsx';
import { Avatar, Thumb } from '../components/ui/Media.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { BatchStatus, ClaimStatus, TempBadge } from '../components/ui/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDrawers } from '../context/DrawerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNow } from '../hooks/useNow.js';
import { formatBatchNo, mealsFromKg } from '../lib/constants.js';
import { formatDayTime, formatKg, formatRelative, formatWindow } from '../lib/format.js';

const sumKg = (list, statuses) => list.filter((r) => statuses.includes(r.status)).reduce((s, r) => s + r.weightKg, 0);

function WeightBreakdown({ listing, reservations }) {
  const rescued = sumKg(reservations, ['collected', 'delivered']);
  const scheduled = sumKg(reservations, ['accepted']);
  const pct = (n) => `${(n / listing.weightKg) * 100}%`;
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-stone" aria-hidden>
        <span className="bg-leaf" style={{ width: pct(rescued) }} />
        <span className="bg-moss-2" style={{ width: pct(scheduled) }} />
      </div>
      <ul className="weight-legend mono mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink">
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-leaf" /> Rescued {formatKg(rescued)}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-moss-2" /> Scheduled {formatKg(scheduled)}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm border border-line bg-stone" /> Available {formatKg(listing.remainingKg)}
        </li>
      </ul>
    </div>
  );
}

function OwnerPanel({ listing, reservations }) {
  const toast = useToast();
  const drawers = useDrawers();
  const withdraw = useWithdrawListing();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const live = ['open', 'reserved'].includes(listing.status);
  const waiting = reservations.filter((r) => r.status === 'pending').length;

  return (
    <div className="side-panel panel flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-bold">Your batch</h2>
        <BatchStatus status={listing.status} />
      </div>
      <p className="mono text-[20px] font-semibold">
        {formatKg(listing.remainingKg)} <span className="text-[12.5px] font-normal text-muted">of {formatKg(listing.weightKg)} available</span>
      </p>
      <WeightBreakdown listing={listing} reservations={reservations} />
      {waiting > 0 && <p className="rounded-md bg-ember-soft px-3 py-2 text-[13px] text-[#7a4204]">{waiting === 1 ? '1 claim is' : `${waiting} claims are`} waiting for you.</p>}
      {listing.status === 'withdrawn' && listing.withdrawnReason && <p className="rounded-md bg-stone px-3 py-2 text-[13px]">Withdrawn: {listing.withdrawnReason}</p>}

      {live &&
        (confirming ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              withdraw.mutate(
                { id: listing.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success(`${formatBatchNo(listing.batchNo)} withdrawn. Open claims were closed.`);
                    setConfirming(false);
                  },
                  onError: (err) => toast.error(err.message),
                },
              );
            }}
          >
            <p className="text-[12.5px] text-ink">Withdrawing declines pending claims and cancels scheduled pickups. NGOs see your reason.</p>
            <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason, e.g. used for staff meals" maxLength={300} aria-label="Reason for withdrawing" autoFocus />
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={withdraw.isPending}>
                Withdraw batch
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button icon={Pencil} onClick={() => drawers.openListing({ listing })}>
              Edit
            </Button>
            <Button variant="ghost" icon={Ban} onClick={() => setConfirming(true)}>
              Withdraw
            </Button>
          </div>
        ))}
      <Button variant={live ? 'ghost' : 'primary'} icon={Repeat} className="self-start" onClick={() => drawers.openListing({ template: listing })}>
        List again
      </Button>
    </div>
  );
}

function ClaimPanel({ listing, myReservation }) {
  const { user, hasRole } = useAuth();
  const location = useLocation();
  const drawers = useDrawers();
  const now = useNow();
  const available = listing.status === 'open' && new Date(listing.pickupEnd).getTime() > now && listing.remainingKg > 0;
  const active = myReservation && ['pending', 'accepted', 'collected', 'delivered'].includes(myReservation.status);

  if (!user) {
    return (
      <div className="side-panel panel flex flex-col gap-3 p-4">
        <h2 className="text-[14px] font-bold">Claim this batch</h2>
        <p className="text-[13px] text-ink">Sign in with an NGO account to claim food and dispatch a courier. Signed-in members see the exact pickup point.</p>
        <ButtonLink to="/login" state={{ from: location.pathname }} variant="primary" block>
          Sign in to claim
        </ButtonLink>
        <ButtonLink to="/register?role=receiver" block>
          Register your NGO
        </ButtonLink>
      </div>
    );
  }
  if (!hasRole('receiver')) {
    return (
      <div className="side-panel panel p-4">
        <h2 className="text-[14px] font-bold">Donor account</h2>
        <p className="mt-1 text-[13px] text-ink">Food providers list surplus. To claim food, an account needs the NGO dispatch role (Account settings).</p>
      </div>
    );
  }
  if (active) {
    return (
      <div className="side-panel panel flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-bold">Your claim</h2>
          <ClaimStatus status={myReservation.status} />
        </div>
        <p className="mono text-[20px] font-semibold">{formatKg(myReservation.weightKg)}</p>
        {myReservation.status === 'accepted' && <PickupCode code={myReservation.pickupCode} hint="Your courier shows this to the donor" />}
        {myReservation.courier && (
          <p className="text-[12.5px] text-ink">
            Courier: <span className="font-semibold text-charcoal">{myReservation.courier.name}</span> · {myReservation.courier.vehicle}
          </p>
        )}
        <Timeline reservation={myReservation} role="receiver" />
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink to={`/requests/${myReservation.id}`} size="sm">
            Claim details
          </ButtonLink>
          <ClaimActions reservation={myReservation} role="receiver" align="start" />
        </div>
      </div>
    );
  }
  return (
    <div className="side-panel panel flex flex-col gap-3 p-4">
      <h2 className="text-[14px] font-bold">Claim this batch</h2>
      {myReservation && (
        <p className="rounded-md bg-stone px-3 py-2 text-[12.5px] text-ink">
          Your earlier claim was {myReservation.status}
          {myReservation.decisionNote ? `: ${myReservation.decisionNote}` : '.'}
        </p>
      )}
      {available ? (
        <>
          <p className="text-[13px] text-ink">
            Up to <span className="mono font-semibold">{formatKg(listing.remainingKg)}</span> (≈ {mealsFromKg(listing.remainingKg)} meals). Choose the weight, a pickup slot and the van or volunteer to send.
          </p>
          <Button variant="primary" icon={HandHeart} onClick={() => drawers.openClaim(listing.id)} className="h-10">
            Claim / Assign
          </Button>
        </>
      ) : (
        <p className="text-[13px] text-ink">
          {listing.status === 'withdrawn' ? 'The donor withdrew this batch.' : listing.status === 'open' ? 'The pickup window has closed.' : 'Everything in this batch has been claimed.'}{' '}
          <Link to="/browse" className="font-semibold text-moss-2 hover:underline">
            See other surplus
          </Link>
        </p>
      )}
    </div>
  );
}

function Facts({ listing, contactPhone, now }) {
  const rows = [
    ['Available', <span className="mono">{formatKg(listing.remainingKg)} of {formatKg(listing.weightKg)}</span>],
    ['Expires', <span className="flex flex-wrap items-center gap-2">{formatDayTime(listing.expiresAt, now)} {['open', 'reserved'].includes(listing.status) && <Countdown to={listing.expiresAt} />}</span>],
    ['Pickup window', formatWindow(listing.pickupStart, listing.pickupEnd, now)],
    listing.preparedAt && ['Prepared', formatDayTime(listing.preparedAt, now)],
    [
      'Pickup point',
      listing.pickup.address ? (
        <span>
          {listing.pickup.address}, {listing.pickup.area}, {listing.pickup.city} <DirectionsLink pickup={listing.pickup} className="ml-1" />
        </span>
      ) : (
        <span>
          {[listing.pickup.area, listing.pickup.city].filter(Boolean).join(', ')} <span className="text-muted">· sign in to see the exact point</span>
        </span>
      ),
    ],
    listing.pickup.instructions && ['Instructions', listing.pickup.instructions],
    ['Contains', listing.allergens.length ? listing.allergens.join(', ') : <span className="text-muted">None declared</span>],
    [
      'Contact',
      contactPhone ? (
        <a href={`tel:${contactPhone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
          <Phone size={12} aria-hidden /> {contactPhone}
        </a>
      ) : (
        <span className="text-muted">Shared with the NGO once a claim is accepted</span>
      ),
    ],
  ].filter(Boolean);
  return (
    <dl className="facts divide-y divide-line-soft overflow-hidden rounded-lg border border-line bg-alabaster">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
          <dt className="text-[12px] font-semibold text-muted">{label}</dt>
          <dd className="text-[13px] text-charcoal">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OwnerClaims({ reservations }) {
  if (!reservations.length) {
    return (
      <EmptyState icon={Inbox} title="No claims yet" compact className="panel">
        NGO dispatch hubs in your city can see this batch now. Claims appear here.
      </EmptyState>
    );
  }
  const order = { pending: 0, accepted: 1, collected: 2 };
  return (
    <ul className="owner-claims panel divide-y divide-line-soft">
      {[...reservations]
        .sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3))
        .map((r) => (
          <li key={r.id} data-claim={r.receiver?.organization?.name} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <Link to={`/requests/${r.id}`} className="text-[13.5px] font-semibold hover:text-moss-2">
                  {r.receiver?.organization?.name}
                </Link>
                <ClaimStatus status={r.status} />
              </p>
              <p className="mono text-[12px] text-ink">
                {formatKg(r.status === 'pending' ? r.requestedKg : r.weightKg)} · pickup {formatDayTime(r.pickupEta)}
                {r.courier && ` · ${r.courier.name}`}
              </p>
              {r.note && <p className="text-[12.5px] text-muted italic">“{r.note}”</p>}
            </div>
            <div className="flex shrink-0 flex-col items-start gap-1.5 md:items-end">
              <TempBadge log={r.tempLogs?.at(-1)} />
              <ClaimActions reservation={r} role="donor" />
            </div>
          </li>
        ))}
    </ul>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const now = useNow();
  const { data, isPending, error, refetch } = useListing(id);
  useDocumentTitle(data ? `${formatBatchNo(data.listing.batchNo)} ${data.listing.title}` : 'Batch');

  if (isPending) return <PageLoader />;
  if (error) {
    return (
      <Page>
        <PageHeader title="Batch unavailable" back={{ to: '/browse', label: 'Surplus feed' }} />
        <ErrorState error={error} onRetry={refetch} />
      </Page>
    );
  }

  const { listing, reservations = [], myReservation } = data;
  const isOwner = Boolean(user) && listing.donor?.id === user.id;
  const contactPhone = listing.pickup.contactPhone ?? myReservation?.listing?.pickup?.contactPhone;

  return (
    <Page>
      <PageHeader
        back={isOwner ? { to: '/listings', label: 'My batches' } : { to: '/browse', label: 'Surplus feed' }}
        eyebrow={formatBatchNo(listing.batchNo)}
        title={listing.title}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <Thumb src={listing.imageUrl} category={listing.category} ratio="4/3" width={560} alt={listing.title} className="!w-full rounded-lg" />
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <Avatar src={listing.donor?.avatarUrl} name={listing.donor?.organization?.name} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{listing.donor?.organization?.name}</p>
                  <p className="text-[12px] text-muted">
                    {[listing.pickup.area, listing.pickup.city].filter(Boolean).join(', ')} · listed {formatRelative(listing.createdAt, now)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <StorageTag storage={listing.storage} />
                <DietTag type={listing.dietType} />
                <span className="inline-flex h-5 items-center rounded border border-line bg-alabaster px-1.5 text-[11px] font-medium text-ink">{categoryLabel(listing.category)}</span>
                {!isOwner && listing.status !== 'open' && <BatchStatus status={listing.status} />}
              </div>
              {listing.description && <p className="text-[13.5px] leading-relaxed text-ink">{listing.description}</p>}
            </div>
          </div>

          <Facts listing={listing} contactPhone={contactPhone} now={now} />

          {listing.pickup.location && (
            <DispatchMap className="h-56" pickups={[{ ...listing, location: listing.pickup.location }]} fitKey={listing.id} />
          )}

          {isOwner && (
            <section>
              <h2 className="mb-2.5 text-[13.5px] font-bold">
                Claims on this batch <span className="mono text-muted">({reservations.length})</span>
              </h2>
              <OwnerClaims reservations={reservations} />
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">{isOwner ? <OwnerPanel listing={listing} reservations={reservations} /> : <ClaimPanel listing={listing} myReservation={myReservation} />}</aside>
      </div>
    </Page>
  );
}
