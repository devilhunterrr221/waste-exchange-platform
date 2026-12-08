import { CircleAlert, RotateCw } from 'lucide-react';
import { cx } from '../../lib/cx.js';
import { Button } from './Button.jsx';

export function EmptyState({ icon: Icon, title, children, action, compact = false }) {
  return (
    <div className={cx('empty', compact && 'empty--compact')}>
      {Icon && <Icon size={compact ? 20 : 26} strokeWidth={1.5} className="empty__icon" aria-hidden />}
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
      {action && <div className="empty__action">{action}</div>}
    </div>
  );
}

/** Placeholder rows shown while data loads. */
export function LoadingRows({ rows = 4, label = 'Loading' }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton__row">
          <span className="skeleton__block skeleton__block--icon" />
          <span className="skeleton__lines">
            <span className="skeleton__block" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            <span className="skeleton__block skeleton__block--short" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <CircleAlert size={20} aria-hidden />
      <div>
        <p className="error-state__title">{error?.status === 404 ? 'Not found' : 'Could not load this'}</p>
        <p className="error-state__body">{error?.message ?? 'Something went wrong.'}</p>
      </div>
      {onRetry && error?.status !== 404 && (
        <Button size="sm" icon={RotateCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
