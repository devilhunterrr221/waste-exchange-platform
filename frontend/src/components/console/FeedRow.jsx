import { motion } from 'framer-motion';
import { MapPin, Pencil, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatBatchNo } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatKg } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';
import { Countdown, URGENCY_BAR, useUrgency } from '../ui/Countdown.jsx';
import { DietTag, StorageTag } from '../ui/FoodMarks.jsx';
import { Thumb } from '../ui/Media.jsx';
import { Badge, BatchStatus } from '../ui/Status.jsx';

const rowMotion = {
  layout: 'position',
  initial: { opacity: 0, y: -10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, height: 0, transition: { duration: 0.15 } },
  transition: { duration: 0.2, ease: 'easeOut' },
};

const CLAIM_LABELS = { pending: 'Claimed · awaiting donor', accepted: 'Pickup scheduled' };

/** A single surplus batch in a ledger-style feed (not a card). */
function RowShell({ listing, selected, onSelect, children, actions }) {
  const { urgency } = useUrgency(listing.expiresAt);
  return (
    <motion.li
      {...rowMotion}
      data-batch={listing.batchNo}
      onClick={() => onSelect?.(listing.id)}
      className={cx(
        'feed-row group relative flex cursor-pointer flex-wrap gap-x-3 gap-y-2 border-b border-line-soft py-2.5 pr-3 pl-4 transition-colors sm:flex-nowrap',
        selected ? 'bg-moss-tint' : 'bg-alabaster hover:bg-[#fbfaf7]',
      )}
    >
      <span className={cx('absolute inset-y-0 left-0 w-[3px]', URGENCY_BAR[urgency])} aria-hidden />
      <Thumb src={listing.imageUrl} category={listing.category} width={56} className="mt-0.5" />
      <div className="min-w-0 flex-1 basis-[calc(100%-68px)] sm:basis-auto">{children}</div>
      {/* Phones: weight and action move to their own line under the batch details. */}
      <div
        className="flex w-full shrink-0 items-center justify-between gap-1.5 pl-[68px] sm:w-auto sm:flex-col sm:items-end sm:pl-0"
        onClick={(e) => e.stopPropagation()}
      >
        {actions}
      </div>
    </motion.li>
  );
}

function Identity({ listing, meta }) {
  return (
    <>
      <div className="flex items-baseline gap-2">
        <span className="mono text-[11px] font-medium whitespace-nowrap text-muted">{formatBatchNo(listing.batchNo)}</span>
        <Countdown to={listing.expiresAt} className="text-[11.5px]" />
      </div>
      <Link
        to={`/food/${listing.id}`}
        onClick={(e) => e.stopPropagation()}
        className="feed-title line-clamp-1 text-[13.5px] leading-snug font-semibold text-charcoal hover:text-moss-2"
      >
        {listing.title}
      </Link>
      {meta && <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-muted">{meta}</p>}
      <div className="mt-1.5 flex flex-wrap gap-1">
        <StorageTag storage={listing.storage} />
        <DietTag type={listing.dietType} />
      </div>
    </>
  );
}

/** NGO view: claimable batch with one-click Claim / Assign. */
export function FeedRow({ listing, selected, onSelect, onClaim }) {
  const location = [listing.pickup?.area, listing.pickup?.city].filter(Boolean).join(', ');
  const meta = (
    <>
      <span className="truncate font-medium text-ink">{listing.donor?.organization?.name}</span>
      <span aria-hidden>·</span>
      <MapPin size={11} className="shrink-0" aria-hidden />
      <span className="truncate">{location}</span>
      {listing.distanceKm != null && <span className="mono shrink-0">{listing.distanceKm} km</span>}
    </>
  );

  let action;
  if (listing.isMine) action = <Badge tone="stone">Your batch</Badge>;
  else if (listing.myClaimStatus) action = <Badge tone={listing.myClaimStatus === 'pending' ? 'amber' : 'moss'} statusKey={listing.myClaimStatus}>{CLAIM_LABELS[listing.myClaimStatus]}</Badge>;
  else if (onClaim) {
    action = (
      <Button size="sm" variant="primary" onClick={() => onClaim(listing.id)}>
        Claim / Assign
      </Button>
    );
  }

  return (
    <RowShell
      listing={listing}
      selected={selected}
      onSelect={onSelect}
      actions={
        <>
          <span className="mono text-[12.5px] leading-tight font-semibold text-charcoal sm:text-right">
            {formatKg(listing.remainingKg)}
            {listing.remainingKg < listing.weightKg && (
              <span className="ml-1 text-[11px] font-normal text-muted sm:ml-0 sm:block">of {formatKg(listing.weightKg)}</span>
            )}
          </span>
          {action}
        </>
      }
    >
      <Identity listing={listing} meta={meta} />
    </RowShell>
  );
}

/** Donor view: one of the donor's own live batches with its claim summary. */
export function BatchRow({ listing, selected, onSelect, onEdit }) {
  const meta = (
    <span className="mono">
      {formatKg(listing.remainingKg)} of {formatKg(listing.weightKg)} left
    </span>
  );
  return (
    <RowShell
      listing={listing}
      selected={selected}
      onSelect={onSelect}
      actions={
        <>
          {listing.pendingClaims > 0 ? (
            <Badge tone="amber" statusKey={`p${listing.pendingClaims}`}>
              <Users size={11} aria-hidden /> {listing.pendingClaims} awaiting you
            </Badge>
          ) : (
            <BatchStatus status={listing.status} />
          )}
          {onEdit && (
            <Button size="sm" variant="ghost" icon={Pencil} onClick={() => onEdit(listing)} aria-label={`Edit ${listing.title}`}>
              Edit
            </Button>
          )}
        </>
      }
    >
      <Identity listing={listing} meta={meta} />
    </RowShell>
  );
}
