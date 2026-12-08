import { AnimatePresence, motion } from 'framer-motion';
import { Bike, Camera, Car, ChevronDown, ExternalLink, Phone, Power, Truck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useClaims, useSetCourierDuty } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { COURIER_KINDS, formatBatchNo, labelOf } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatKg, formatTime } from '../../lib/format.js';
import { unsplash, unsplashSrcSet } from '../../lib/images.js';
import { PickupCode } from '../requests/PickupCode.jsx';
import { Button } from '../ui/Button.jsx';
import { DirectionsLink } from '../ui/DirectionsLink.jsx';
import { EmptyState } from '../ui/Feedback.jsx';
import { StageBadge, TempBadge } from '../ui/Status.jsx';
import { AssignSelect, DeliverButton, TemperatureForm, courierOption } from './DispatchActions.jsx';

const KIND_ICONS = { van: Truck, tempo: Truck, two_wheeler: Bike, volunteer_car: Car };
const GRID = 'md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1.7fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,1fr)_28px] md:items-center md:gap-3';

/** On phones each cell is "label ... value"; `stack` puts long values under the label instead. */
function Cell({ label, children, className, stack = false }) {
  return (
    <div
      role="cell"
      className={cx('flex min-w-0 gap-3 py-0.5 md:block md:py-0', stack ? 'flex-col gap-1' : 'items-center justify-between', className)}
    >
      <span className="text-[11.5px] text-muted md:hidden">{label}</span>
      <div className={cx('min-w-0', !stack && 'text-right md:text-left')}>{children}</div>
    </div>
  );
}

function PhotoStrip({ photos, title }) {
  if (!photos.length) {
    return (
      <p className="flex items-center gap-1.5 text-[12px] text-muted">
        <Camera size={13} aria-hidden /> Verification photos are attached when the donor confirms handover.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {photos.map((src, i) => (
        <a key={src} href={unsplash(src, 1200, 900)} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[4/3] overflow-hidden rounded-md border border-line bg-stone">
          <img src={unsplash(src, 240, 180)} srcSet={unsplashSrcSet(src, 240, 180)} alt={`${title}: pickup photo ${i + 1}`} loading="lazy" className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]" />
          <span className="absolute bottom-1 left-1 rounded bg-charcoal/70 px-1.5 text-[10.5px] font-medium text-white">{i === 0 ? 'Packed food' : 'Loading'}</span>
        </a>
      ))}
    </div>
  );
}

function RowDrawer({ courier, fleet, unassignedClaims }) {
  const { task } = courier;
  const duty = useSetCourierDuty();
  const toast = useToast();

  if (!task) {
    const claimOptions = unassignedClaims
      .filter((r) => r.weightKg <= courier.capacityKg)
      .map((r) => ({
        value: r.id,
        reservationId: r.id,
        courierId: courier.id,
        label: `${formatBatchNo(r.listing.batchNo)} · ${r.listing.title} · ${formatKg(r.weightKg)}`,
      }));
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="text-[12.5px] text-ink">
          <p>
            {labelOf(COURIER_KINDS, courier.kind)} · carries up to <span className="mono">{formatKg(courier.capacityKg)}</span>
          </p>
          <a href={`tel:${courier.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
            <Phone size={12} aria-hidden /> {courier.phone}
          </a>
          <div className="mt-3">
            <Button
              size="sm"
              icon={Power}
              loading={duty.isPending}
              onClick={() =>
                duty.mutate(
                  { id: courier.id, onDuty: courier.status === 'off_duty' },
                  {
                    onSuccess: () => toast.success(`${courier.name} is now ${courier.status === 'off_duty' ? 'on duty' : 'off duty'}`),
                    onError: (err) => toast.error(err.message),
                  },
                )
              }
            >
              {courier.status === 'off_duty' ? 'Put on duty' : 'Mark off duty'}
            </Button>
          </div>
        </div>
        {courier.status === 'available' &&
          (claimOptions.length ? (
            <AssignSelect
              options={claimOptions}
              label="Send to a claim without a courier"
              success={(o) => `${courier.name} assigned to ${o.label.split(' · ')[0]}`}
            />
          ) : (
            <p className="text-[12px] text-muted">Every open claim already has a courier. Claim a batch from the feed to dispatch {courier.name.split(' ')[0]}.</p>
          ))}
      </div>
    );
  }

  const reassign = fleet
    .filter((c) => c.status === 'available' && c.id !== courier.id)
    .map((c) => courierOption(c, task.weightKg));

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">Photo verification</p>
        <PhotoStrip photos={task.photos} title={task.title} />
      </div>
      <div className="flex flex-col gap-3 text-[12.5px]">
        <div>
          <p className="eyebrow mb-1">Route</p>
          <p className="text-ink">
            <span className="font-semibold text-charcoal">Pickup</span> · {task.donorName}, {task.pickupAddress}{' '}
            <DirectionsLink pickup={{ location: task.pickupPoint, address: task.pickupAddress }} className="ml-1" />
          </p>
          <p className="text-ink">
            <span className="font-semibold text-charcoal">Drop-off</span> · {task.dropoffName}
          </p>
          <a href={`tel:${courier.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
            <Phone size={12} aria-hidden /> Call {courier.name.split(' ')[0]} · {courier.phone}
          </a>
        </div>
        {task.pickupCode && <PickupCode code={task.pickupCode} compact className="self-start" />}
        {['to_pickup', 'to_dropoff'].includes(courier.status) && <TemperatureForm task={task} />}
        <div className="flex flex-wrap items-end gap-2">
          {courier.status === 'to_dropoff' && <DeliverButton task={task} />}
          <Link to={`/requests/${task.reservationId}`} className="btn btn-sm btn-ghost">
            <ExternalLink size={14} aria-hidden /> Claim details
          </Link>
        </div>
        {courier.status !== 'to_dropoff' && reassign.length > 0 && (
          <AssignSelect
            reservationId={task.reservationId}
            options={reassign}
            label="Reassign to"
            confirmLabel="Reassign"
            success={(o) => `${formatBatchNo(task.batchNo)} reassigned to ${o.label.split(' · ')[0]}`}
          />
        )}
      </div>
    </div>
  );
}

/** NGO dispatch: every van / volunteer with its current collection, ETA, payload and temperature log. */
export function AssignmentsTable({ fleet, onAddCourier, expandedId, onExpand }) {
  const { data: claims } = useClaims({ status: 'pending,accepted', as: 'receiver' });
  const unassignedClaims = (claims?.items ?? []).filter((r) => !r.courier);
  const onRoad = fleet.filter((c) => c.task).length;
  const available = fleet.filter((c) => c.status === 'available').length;

  return (
    <section id="fleet" className="assignments panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-[13.5px] font-bold text-charcoal">Driver &amp; Collection Assignments</h2>
          <p className="mono text-[11.5px] text-muted">
            {onRoad} on a collection · {available} available · {fleet.length - onRoad - available} off duty
          </p>
        </div>
        <Button size="sm" icon={UserPlus} onClick={onAddCourier}>
          Add van / volunteer
        </Button>
      </div>

      {fleet.length === 0 ? (
        <EmptyState icon={Truck} title="No vans or volunteers yet" compact action={<Button size="sm" variant="primary" icon={UserPlus} onClick={onAddCourier}>Add your first courier</Button>}>
          Add the vehicles and volunteer drivers you dispatch so you can assign them to claimed batches.
        </EmptyState>
      ) : (
        <div role="table" aria-label="Driver and collection assignments">
          <div role="row" className={cx('hidden border-b border-line-soft bg-stone/60 px-4 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase', GRID)}>
            <span role="columnheader">Vehicle / courier</span>
            <span role="columnheader">Current task</span>
            <span role="columnheader">ETA</span>
            <span role="columnheader">Payload</span>
            <span role="columnheader">Temp log</span>
            <span role="columnheader" className="sr-only">
              Details
            </span>
          </div>
          {fleet.map((courier) => {
            const Icon = KIND_ICONS[courier.kind] ?? Truck;
            const open = expandedId === courier.id;
            const { task } = courier;
            return (
              <motion.div layout="position" transition={{ duration: 0.2 }} key={courier.id} data-courier={courier.name} className="fleet-row border-b border-line-soft last:border-b-0">
                <div
                  role="row"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={() => onExpand(open ? null : courier.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onExpand(open ? null : courier.id))}
                  className={cx('cursor-pointer px-4 py-3 transition-colors', GRID, open ? 'bg-moss-tint' : 'hover:bg-[#fbfaf7]')}
                >
                  <div role="cell" className="flex min-w-0 items-center gap-2.5 pb-1.5 md:pb-0">
                    <span className={cx('grid size-8 shrink-0 place-items-center rounded-md', task ? 'bg-moss text-white' : 'bg-stone text-muted')}>
                      <Icon size={15} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-charcoal">{courier.name}</p>
                      <p className="mono truncate text-[11px] text-muted">{courier.vehicle || labelOf(COURIER_KINDS, courier.kind)}</p>
                    </div>
                  </div>
                  <Cell label="Current task" stack>
                    {task ? (
                      <div className="flex min-w-0 flex-col items-start gap-1">
                        <p className="w-full truncate text-[12.5px] text-charcoal" title={task.title}>
                          <span className="mono text-muted">{formatBatchNo(task.batchNo)}</span> {task.title}
                        </p>
                        <StageBadge stage={courier.status} />
                      </div>
                    ) : (
                      <StageBadge stage={courier.status} />
                    )}
                  </Cell>
                  <Cell label="ETA">
                    {task?.eta ? (
                      <p className="mono text-[12.5px] text-charcoal">
                        {formatTime(task.eta)}
                        <span className="block text-[11px] text-muted">{task.etaKind === 'dropoff' ? 'drop-off' : 'pickup'}</span>
                      </p>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </Cell>
                  <Cell label="Payload">
                    <p className="mono text-[12.5px] text-charcoal">
                      {task ? formatKg(task.weightKg) : '—'}
                      <span className="block text-[11px] text-muted">of {formatKg(courier.capacityKg)}</span>
                    </p>
                  </Cell>
                  <Cell label="Temp log">{task ? <TempBadge log={task.tempLog} /> : <span className="text-faint">—</span>}</Cell>
                  <div role="cell" className="hidden justify-end md:flex">
                    <ChevronDown size={16} className={cx('text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
                  </div>
                </div>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      key="drawer"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="row-drawer border-t border-line-soft bg-linen px-4 py-4">
                        <RowDrawer courier={courier} fleet={fleet} unassignedClaims={unassignedClaims} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
