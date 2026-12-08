import { Bike, Car, HandHeart, MapPin, Truck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useClaimBatch, useFleet, useListing } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { useNow } from '../../hooks/useNow.js';
import { formatBatchNo, mealsFromKg } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatDayTime, formatKg, pickupSlots } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';
import { Countdown } from '../ui/Countdown.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { ErrorState, LoadingRows } from '../ui/Feedback.jsx';
import { Field, FormError, FormField, Select } from '../ui/Field.jsx';
import { DietTag, StorageTag } from '../ui/FoodMarks.jsx';
import { Thumb } from '../ui/Media.jsx';

const KIND_ICONS = { van: Truck, tempo: Truck, two_wheeler: Bike, volunteer_car: Car };
const BUSY_LABEL = { awaiting_donor: 'On another claim', to_pickup: 'On a pickup', to_dropoff: 'Delivering', off_duty: 'Off duty' };

function ClaimForm({ listing, fleet, claim, onDone, onAddCourier }) {
  const now = useNow();
  const toast = useToast();
  const slots = pickupSlots(listing.pickupStart, listing.pickupEnd, now);
  const firstAvailable = fleet.find((c) => c.status === 'available' && c.capacityKg >= listing.remainingKg);
  const form = useForm({
    weightKg: String(listing.remainingKg),
    pickupEta: slots[0]?.toISOString() ?? '',
    note: '',
    courierId: firstAvailable?.id ?? '',
  });
  const [formError, setFormError] = useState(null);
  const kg = Number(form.values.weightKg) || 0;

  const submit = (e) => {
    e.preventDefault();
    setFormError(null);
    claim.mutate(
      { listingId: listing.id, ...form.values },
      {
        onSuccess: ({ reservation }) => {
          const courier = reservation.courier ? ` · ${reservation.courier.name} assigned` : '';
          toast.success(`Claimed ${formatKg(reservation.weightKg)} of ${formatBatchNo(listing.batchNo)}${courier}. Waiting for the donor to accept.`);
          onDone();
        },
        onError: (err) => {
          if (!form.applyApiError(err)) setFormError(err.message);
        },
      },
    );
  };

  if (!slots.length) return <p className="rounded-md bg-stone px-3 py-2 text-[13px] text-ink">The pickup window for this batch has closed.</p>;

  return (
    <form id="claim-form" className="claim-form flex flex-col gap-5" onSubmit={submit} noValidate>
      <FormError message={formError} />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          form={form}
          name="weightKg"
          label="Claim"
          type="number"
          min={0.1}
          max={listing.remainingKg}
          step="0.5"
          inputMode="decimal"
          suffix="kg"
          hint={`Up to ${formatKg(listing.remainingKg)} · ≈ ${mealsFromKg(kg)} meals`}
        />
        <Field label="Pickup time" htmlFor="pickupEta" error={form.error('pickupEta')}>
          <Select {...form.bind('pickupEta')}>
            {slots.map((slot) => (
              <option key={slot.toISOString()} value={slot.toISOString()}>
                {formatDayTime(slot, now)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Assign van / volunteer" error={form.error('courierId')}>
        <div className="courier-picker overflow-hidden rounded-lg border border-line bg-alabaster" role="radiogroup" aria-label="Assign van or volunteer">
          {fleet.map((c) => {
            const Icon = KIND_ICONS[c.kind] ?? Truck;
            const tooSmall = c.capacityKg < kg;
            const disabled = c.status !== 'available' || tooSmall;
            const checked = form.values.courierId === c.id;
            return (
              <label
                key={c.id}
                className={cx(
                  'flex items-center gap-3 border-b border-line-soft px-3 py-2.5 last:border-b-0',
                  disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer hover:bg-[#fbfaf7]',
                  checked && 'bg-moss-tint',
                )}
              >
                <input type="radio" name="courierId" value={c.id} checked={checked} disabled={disabled} onChange={() => form.setValue('courierId', c.id)} className="accent-moss" />
                <span className={cx('grid size-8 shrink-0 place-items-center rounded-md', checked ? 'bg-moss text-white' : 'bg-stone text-muted')}>
                  <Icon size={15} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-charcoal">{c.name}</span>
                  <span className="mono block truncate text-[11px] text-muted">{c.vehicle}</span>
                </span>
                <span className="mono text-right text-[11.5px] text-muted">
                  up to {formatKg(c.capacityKg)}
                  <span className={cx('block', disabled ? 'text-terracotta' : 'text-leaf')}>
                    {c.status !== 'available' ? BUSY_LABEL[c.status] : tooSmall ? 'Too small' : 'Available'}
                  </span>
                </span>
              </label>
            );
          })}
          <label className={cx('flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-[#fbfaf7]', form.values.courierId === '' && 'bg-moss-tint')}>
            <input type="radio" name="courierId" value="" checked={form.values.courierId === ''} onChange={() => form.setValue('courierId', '')} className="accent-moss" />
            <span className="text-[13px] text-ink">Assign later from the fleet table</span>
          </label>
        </div>
        {fleet.length === 0 && (
          <button type="button" onClick={onAddCourier} className="mt-1 inline-flex items-center gap-1 self-start text-[12.5px] font-semibold text-moss-2 hover:underline">
            <UserPlus size={13} aria-hidden /> Add your first van or volunteer
          </button>
        )}
      </Field>

      <FormField form={form} name="note" label="Note for the donor" as="textarea" rows={2} optional maxLength={500} placeholder="Who is this for? e.g. Dinner line for 70 people at Hadapsar station" />
    </form>
  );
}

/** "Claim / Assign": request part of a batch and dispatch a van or volunteer for it. */
export function ClaimDrawer({ open, onClose, listingId, onAddCourier }) {
  const { data, isPending, error, refetch } = useListing(listingId);
  const fleet = useFleet({ enabled: open });
  const listing = data?.listing;
  const claim = useClaimBatch();

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={HandHeart}
      title="Claim & assign"
      subtitle="The donor accepts the claim; your courier then sees the pickup code."
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="claim-form" variant="primary" loading={claim.isPending} disabled={!listing || listing.status !== 'open'}>
            Claim batch
          </Button>
        </>
      }
    >
      {isPending || fleet.isPending ? (
        <LoadingRows rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          <div className="mb-5 flex gap-3 rounded-lg border border-line bg-alabaster p-3">
            <Thumb src={listing.imageUrl} category={listing.category} ratio="4/3" width={104} />
            <div className="min-w-0 flex-1">
              <p className="mono text-[11px] text-muted">{formatBatchNo(listing.batchNo)}</p>
              <p className="text-[13.5px] leading-snug font-semibold text-charcoal">{listing.title}</p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-muted">
                <MapPin size={11} aria-hidden /> {listing.donor?.organization?.name} · {listing.pickup.area}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <StorageTag storage={listing.storage} />
                <DietTag type={listing.dietType} />
                <Countdown to={listing.expiresAt} />
              </div>
            </div>
          </div>
          {listing.status !== 'open' ? (
            <p className="rounded-md bg-stone px-3 py-2 text-[13px] text-ink">This batch is no longer open for claims.</p>
          ) : (
            <ClaimForm key={listing.id} listing={listing} fleet={fleet.data?.items ?? []} claim={claim} onDone={onClose} onAddCourier={onAddCourier} />
          )}
        </>
      )}
    </Drawer>
  );
}
