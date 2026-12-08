import { Camera, Phone } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useClaim, useFleet } from '../api/hooks.js';
import { AssignSelect, DeliverButton, TemperatureForm, courierOption } from '../components/console/DispatchActions.jsx';
import { Page, PageLoader } from '../components/layout/AppLayout.jsx';
import { ClaimActions } from '../components/requests/ClaimActions.jsx';
import { PickupCode } from '../components/requests/PickupCode.jsx';
import { Timeline } from '../components/requests/Timeline.jsx';
import { DirectionsLink } from '../components/ui/DirectionsLink.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { DietTag, StorageTag } from '../components/ui/FoodMarks.jsx';
import { Avatar, Thumb } from '../components/ui/Media.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { ClaimStatus, TempBadge } from '../components/ui/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useNow } from '../hooks/useNow.js';
import { ALL_ORG_TYPES, formatBatchNo, labelOf, mealsFromKg } from '../lib/constants.js';
import { formatDayTime, formatKg, formatWindow } from '../lib/format.js';
import { unsplash, unsplashSrcSet } from '../lib/images.js';

const tel = (phone) => `tel:${phone.replace(/\s/g, '')}`;

function NgoDispatch({ r }) {
  const fleet = useFleet({ enabled: ['pending', 'accepted'].includes(r.status) });
  const task = {
    reservationId: r.id,
    batchNo: r.listing.batchNo,
    storage: r.listing.storage,
    dropoffName: r.receiver?.organization?.name,
  };
  const options = (fleet.data?.items ?? []).filter((c) => c.status === 'available').map((c) => courierOption(c, r.weightKg));
  return (
    <div className="flex flex-col gap-3">
      {['accepted', 'collected'].includes(r.status) && <TemperatureForm task={task} />}
      {r.status === 'collected' && (
        <div>
          <DeliverButton task={task} />
        </div>
      )}
      {['pending', 'accepted'].includes(r.status) && (
        <AssignSelect reservationId={r.id} options={options} label={r.courier ? 'Reassign to' : 'Assign a van or volunteer'} confirmLabel={r.courier ? 'Reassign' : 'Assign'} success={(o) => `${o.label.split(' · ')[0]} assigned to ${formatBatchNo(r.listing.batchNo)}`} />
      )}
    </div>
  );
}

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const now = useNow();
  const { data, isPending, error, refetch } = useClaim(id);
  useDocumentTitle(data ? `Claim · ${formatBatchNo(data.reservation.listing.batchNo)}` : 'Claim');

  if (isPending) return <PageLoader />;
  if (error) {
    return (
      <Page>
        <PageHeader title="Claim unavailable" back={{ to: '/requests', label: 'Claims' }} />
        <ErrorState error={error} onRetry={refetch} />
      </Page>
    );
  }

  const r = data.reservation;
  const { listing } = r;
  const role = r.donor?.id === user.id ? 'donor' : 'receiver';
  const counterpart = role === 'donor' ? r.receiver : r.donor;
  const open = ['pending', 'accepted', 'collected'].includes(r.status);
  const partial = r.status !== 'pending' && r.weightKg < r.requestedKg;
  const contactPhone = listing.pickup?.contactPhone;

  const facts = [
    ['Weight', <span className="mono">{formatKg(r.status === 'pending' ? r.requestedKg : r.weightKg)} · ≈ {mealsFromKg(r.weightKg)} meals{partial && ` (claimed ${formatKg(r.requestedKg)})`}</span>],
    [r.collectedAt ? 'Picked up' : 'Planned pickup', <span className="mono">{formatDayTime(r.collectedAt ?? r.pickupEta, now)}</span>],
    r.deliveredAt && ['Delivered', <span className="mono">{formatDayTime(r.deliveredAt, now)}</span>],
    ['Pickup window', formatWindow(listing.pickupStart, listing.pickupEnd, now)],
    [
      'Pickup point',
      <span>
        {listing.pickup.address}, {listing.pickup.area} <DirectionsLink pickup={listing.pickup} className="ml-1" />
        {listing.pickup.instructions && <span className="block text-[12px] text-muted">{listing.pickup.instructions}</span>}
      </span>,
    ],
    [
      role === 'donor' ? 'NGO' : 'Donor',
      <span className="flex items-center gap-2">
        <Avatar src={counterpart?.avatarUrl} name={counterpart?.organization?.name} size={28} />
        <span>
          <span className="block font-semibold">{counterpart?.organization?.name}</span>
          <span className="block text-[12px] text-muted">
            {labelOf(ALL_ORG_TYPES, counterpart?.organization?.type)} · {counterpart?.name}
          </span>
        </span>
      </span>,
    ],
    [
      'Phone',
      counterpart?.phone || (role === 'receiver' && contactPhone) ? (
        <a href={tel(counterpart?.phone ?? contactPhone)} className="inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
          <Phone size={12} aria-hidden /> {counterpart?.phone ?? contactPhone}
        </a>
      ) : (
        <span className="text-muted">Shared once the claim is accepted</span>
      ),
    ],
    [
      'Courier',
      r.courier ? (
        <span>
          <span className="font-semibold">{r.courier.name}</span> · {r.courier.vehicle}
          {r.courier.phone && (
            <a href={tel(r.courier.phone)} className="ml-2 inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
              <Phone size={12} aria-hidden /> {r.courier.phone}
            </a>
          )}
        </span>
      ) : (
        <span className="text-muted">Not assigned yet</span>
      ),
    ],
    ['Temperature', r.tempLogs?.length ? <span className="flex flex-wrap gap-1.5">{r.tempLogs.map((t, i) => <TempBadge key={i} log={t} />)}</span> : <span className="text-muted">No reading yet</span>],
    r.note && ['Note from NGO', `“${r.note}”`],
    r.decisionNote && !open && ['Reason', r.decisionNote],
  ].filter(Boolean);

  return (
    <Page>
      <PageHeader back={{ to: '/requests', label: 'Claims' }} eyebrow={`Claim on ${formatBatchNo(listing.batchNo)}`} title={listing.title} actions={<ClaimStatus status={r.status} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex gap-4">
            <Thumb src={listing.imageUrl} category={listing.category} ratio="4/3" width={160} />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                <StorageTag storage={listing.storage} />
                <DietTag type={listing.dietType} />
              </div>
              <Link to={`/food/${listing.id}`} className="text-[13px] font-semibold text-moss-2 hover:underline">
                View batch
              </Link>
            </div>
          </div>

          {role === 'receiver' && r.status === 'accepted' && <PickupCode code={r.pickupCode} hint="Give this to your courier; the donor asks for it at handover." className="self-start" />}

          {open && (
            <div className="action-panel flex flex-col gap-3 rounded-lg border border-line border-l-[3px] border-l-moss bg-alabaster p-4">
              <p className="text-[13px] text-ink">
                {role === 'donor'
                  ? r.status === 'pending'
                    ? 'Accept to reserve this weight and share your contact number with the NGO, or decline with a reason.'
                    : r.status === 'accepted'
                      ? 'When the courier arrives, ask for their 4-digit code and enter it to confirm the handover.'
                      : `Handed over. ${r.receiver?.organization?.name} is taking it to their drop-off centre.`
                  : r.status === 'pending'
                    ? 'The donor has not responded yet. You can assign or change the courier meanwhile.'
                    : r.status === 'accepted'
                      ? 'Log the food temperature at pickup. Cancel early if your courier cannot make it.'
                      : 'On the way to your drop-off centre. Mark it delivered on arrival.'}
              </p>
              <ClaimActions reservation={r} role={role} align="start" />
              {role === 'receiver' && <NgoDispatch r={r} />}
            </div>
          )}

          <dl className="divide-y divide-line-soft overflow-hidden rounded-lg border border-line bg-alabaster">
            {facts.map(([label, value]) => (
              <div key={label} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
                <dt className="text-[12px] font-semibold text-muted">{label}</dt>
                <dd className="text-[13px] text-charcoal">{value}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h2 className="mb-2.5 flex items-center gap-1.5 text-[13.5px] font-bold">
              <Camera size={14} aria-hidden /> Photo verification
            </h2>
            {r.photos?.length ? (
              <div className="grid max-w-lg grid-cols-2 gap-2.5">
                {r.photos.map((src, i) => (
                  <img key={src} src={unsplash(src, 320, 240)} srcSet={unsplashSrcSet(src, 320, 240)} alt={`Pickup photo ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-md border border-line object-cover" />
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] text-muted">Photos are attached when the donor confirms the handover.</p>
            )}
          </section>
        </div>
        <aside className="panel self-start p-4 lg:sticky lg:top-20">
          <h2 className="mb-3 text-[13.5px] font-bold">Progress</h2>
          <Timeline reservation={r} role={role} />
        </aside>
      </div>
    </Page>
  );
}
