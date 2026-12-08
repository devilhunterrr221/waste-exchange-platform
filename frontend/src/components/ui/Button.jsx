import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cx } from '../../lib/cx.js';

const classes = (variant, size, block, className) =>
  cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', block && 'w-full', className);

export function Button({ variant = 'secondary', size, block, icon: Icon, loading = false, type = 'button', className, children, disabled, ...props }) {
  return (
    <button type={type} className={classes(variant, size, block, className)} disabled={disabled || loading} {...props}>
      {loading ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : Icon && <Icon size={15} aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ to, variant = 'secondary', size, block, icon: Icon, className, children, ...props }) {
  return (
    <Link to={to} className={classes(variant, size, block, className)} {...props}>
      {Icon && <Icon size={15} aria-hidden />}
      {children}
    </Link>
  );
}
