import { CircleAlert, RotateCw } from 'lucide-react';
import { cx } from '../../lib/cx.js';
import { Button } from './Button.jsx';

export function EmptyState({ icon: Icon, title, children, action, compact = false, className }) {
  return (
    <div
      className={cx(
        'empty flex flex-col',
        compact ? 'items-start px-4 py-5 text-left' : 'items-center rounded-lg border border-dashed border-line bg-alabaster px-6 py-12 text-center',
        className,
      )}
    >
      {Icon && <Icon size={compact ? 18 : 24} strokeWidth={1.6} className="mb-2 text-faint" aria-hidden />}
      <p className="font-semibold text-charcoal">{title}</p>
      {children && <p className="mt-1 max-w-md text-[13px] text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Placeholder rows while data loads. */
export function LoadingRows({ rows = 4, className }) {
  return (
    <div className={cx('divide-y divide-line-soft', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="size-12 shrink-0 animate-pulse rounded-md bg-stone" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-3 animate-pulse rounded bg-stone" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            <span className="h-3 w-1/3 animate-pulse rounded bg-stone" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div role="alert" className={cx('flex items-start gap-3 rounded-lg border border-[#ecc9bb] bg-terracotta-soft p-4 text-[#8a2e08]', className)}>
      <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex-1">
        <p className="font-semibold">{error?.status === 404 ? 'Not found' : 'Could not load this'}</p>
        <p className="text-[13px]">{error?.message ?? 'Something went wrong.'}</p>
      </div>
      {onRetry && error?.status !== 404 && (
        <Button size="sm" icon={RotateCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
