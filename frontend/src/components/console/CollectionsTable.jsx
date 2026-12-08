import { AnimatePresence, motion } from 'framer-motion';
import { Bike, Car, ChevronDown, Inbox, MessageSquare, Phone, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatBatchNo } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatKg, formatTime } from '../../lib/format.js';
import { unsplash, unsplashSrcSet } from '../../lib/images.js';
import { ClaimActions } from '../requests/ClaimActions.jsx';
import { EmptyState } from '../ui/Feedback.jsx';
import { ClaimStatus, TempBadge } from '../ui/Status.jsx';

const KIND_ICONS = { van: Truck, tempo: Truck, two_wheeler: Bike, volunteer_car: Car };
const GRID = 'md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,0.7fr)_minmax(0,0.95fr)_minmax(0,1.6fr)] md:items-center md:gap-3';
const ORDER = { pending: 0, accepted: 1, collected: 2 };

function Cell({ label, children, className }) {
  return (
    <div role="cell" className={cx('flex items-center justify-between gap-3 py-0.5 md:block md:py-0', className)}>
      <span className="text-[11.5px] text-muted md:hidden">{label}</span>
      <div className="min-w-0 text-right md:text-left">{children}</div>
    </div>
  );
}

/** Donor view: claims on the donor's batches, with inline accept / decline / handover. */
export function CollectionsTable({ collections }) {
  const [expanded, setExpanded] = useState(null);
  const rows = [...collections].sort((a, b) => ORDER[a.status] - ORDER[b.status] || new Date(a.pickupEta) - new Date(b.pickupEta));

  return (
    <section id="collections" className="collections panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-[13.5px] font-bold text-charcoal">Collections &amp; NGO Claims</h2>
          <p className="mono text-[11.5px] text-muted">
            {rows.filter((r) => r.status === 'pending').length} awaiting you · {rows.filter((r) => r.status === 'accepted').length} scheduled ·{' '}
            {rows.filter((r) => r.status === 'collected').length} en route
          </p>
        </div>
        <Link to="/requests" className="text-[12.5px] font-semibold text-moss-2 hover:underline">
          Full history
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Inbox} title="No claims on your batches right now" compact>
          When an NGO claims your surplus it appears here for you to accept, and you will see the courier heading your way.
        </EmptyState>
      ) : (
        <div role="table" aria-label="Collections and NGO claims">
          <div role="row" className={cx('hidden border-b border-line-soft bg-stone/60 px-4 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase', GRID)}>
            <span role="columnheader">NGO</span>
            <span role="columnheader">Batch</span>
            <span role="columnheader">Courier</span>
            <span role="columnheader">Pickup</span>
            <span role="columnheader">Temp log</span>
            <span role="columnheader" className="text-right">
              Action
            </span>
          </div>
          <AnimatePresence initial={false}>
            {rows.map((r) => {
              const open = expanded === r.id;
              const CourierIcon = KIND_ICONS[r.courier?.kind] ?? Truck;
              return (
                <motion.div
                  key={r.id}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  data-claim={r.receiver?.organization?.name}
                  className="collection-row border-b border-line-soft last:border-b-0"
                >
                  <div role="row" className={cx('px-4 py-3', GRID, open && 'bg-moss-tint')}>
                    <div role="cell" className="flex min-w-0 items-center justify-between gap-2 pb-1.5 md:pb-0">
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : r.id)}
                        aria-expanded={open}
                        className="flex min-w-0 items-center gap-1.5 text-left"
                      >
                        <ChevronDown size={14} className={cx('shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
                        <span className="truncate text-[13px] font-semibold text-charcoal">{r.receiver?.organization?.name}</span>
                      </button>
                      <span className="md:hidden">
                        <ClaimStatus status={r.status} label={r.status === 'collected' ? 'En route' : undefined} />
                      </span>
                    </div>
                    <Cell label="Batch">
                      <p className="truncate text-[12.5px] text-charcoal">
                        <span className="mono text-muted">{formatBatchNo(r.listing?.batchNo)}</span> {r.listing?.title}
                      </p>
                      <p className="mono text-[11.5px] text-muted">
                        {formatKg(r.status === 'pending' ? r.requestedKg : r.weightKg)}
                        {r.status !== 'pending' && r.weightKg < r.requestedKg && ` of ${formatKg(r.requestedKg)} claimed`}
                      </p>
                    </Cell>
                    <Cell label="Courier">
                      {r.courier ? (
                        <p className="flex min-w-0 items-center justify-end gap-1.5 text-[12.5px] text-charcoal md:justify-start">
                          <CourierIcon size={13} className="shrink-0 text-moss-2" aria-hidden />
                          <span className="truncate">{r.courier.name}</span>
                        </p>
                      ) : (
                        <span className="text-[12px] text-faint">Not assigned yet</span>
                      )}
                    </Cell>
                    <Cell label="Pickup">
                      <span className="mono text-[12.5px] text-charcoal">{r.status === 'collected' ? `Out ${formatTime(r.collectedAt)}` : formatTime(r.pickupEta)}</span>
                    </Cell>
                    <Cell label="Temp log">
                      <TempBadge log={r.tempLogs?.at(-1)} />
                    </Cell>
                    <div role="cell" className="flex flex-col items-stretch gap-1.5 pt-2 md:items-end md:pt-0">
                      <span className="hidden md:inline-flex">
                        <ClaimStatus status={r.status} label={r.status === 'collected' ? `En route to ${r.receiver?.organization?.name?.split(' ')[0]}` : undefined} />
                      </span>
                      <ClaimActions reservation={r} role="donor" />
                    </div>
                  </div>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                        <div className="grid gap-4 border-t border-line-soft bg-linen px-4 py-3.5 text-[12.5px] md:grid-cols-2">
                          <div className="flex flex-col gap-1.5 text-ink">
                            {r.note && (
                              <p className="flex gap-1.5">
                                <MessageSquare size={13} className="mt-0.5 shrink-0 text-muted" aria-hidden />“{r.note}”
                              </p>
                            )}
                            {r.receiver?.phone && (
                              <a href={`tel:${r.receiver.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
                                <Phone size={12} aria-hidden /> NGO {r.receiver.phone}
                              </a>
                            )}
                            {r.courier?.phone && (
                              <a href={`tel:${r.courier.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-moss-2 hover:underline">
                                <Phone size={12} aria-hidden /> {r.courier.name} · {r.courier.vehicle}
                              </a>
                            )}
                            <Link to={`/requests/${r.id}`} className="font-semibold text-moss-2 hover:underline">
                              Open claim timeline
                            </Link>
                          </div>
                          {r.photos?.length > 0 && (
                            <div className="grid grid-cols-2 gap-2">
                              {r.photos.map((src, i) => (
                                <img key={src} src={unsplash(src, 240, 180)} srcSet={unsplashSrcSet(src, 240, 180)} alt={`Pickup photo ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-md border border-line object-cover" />
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
