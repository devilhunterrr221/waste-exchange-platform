import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../lib/cx.js';

export function Field({ label, htmlFor, hint, error, optional, className, children }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {optional && <span className="ml-1.5 font-normal text-faint">optional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[12px] text-terracotta" id={`${htmlFor}-error`}>
          {error}
        </p>
      ) : (
        hint && <p className="text-[12px] text-muted">{hint}</p>
      )}
    </div>
  );
}

/** Native select with a lucide chevron (no inline SVG backgrounds). */
export function Select({ className, children, ...props }) {
  return (
    <div className={cx('relative', className)}>
      <select className="input" {...props}>
        {children}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

/** A labelled input, select or textarea bound to a useForm() instance. */
export function FormField({ form, name, label, hint, optional, as = 'input', className, children, suffix, ...inputProps }) {
  const bound = form.bind(name);
  let control;
  if (as === 'select') {
    control = (
      <Select {...bound} {...inputProps}>
        {children}
      </Select>
    );
  } else if (as === 'textarea') {
    control = <textarea className="input" {...bound} {...inputProps} />;
  } else {
    control = <input className={cx('input', suffix && 'rounded-r-none')} {...bound} {...inputProps} />;
  }

  return (
    <Field label={label} htmlFor={name} hint={hint} error={form.error(name)} optional={optional} className={className}>
      {suffix ? (
        <div className="flex">
          {control}
          <span className="mono inline-flex items-center rounded-r-md border border-l-0 border-line bg-stone px-2.5 text-[12px] text-muted">
            {suffix}
          </span>
        </div>
      ) : (
        control
      )}
    </Field>
  );
}

export function PasswordField({ form, name, label, hint, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} htmlFor={name} hint={hint} error={form.error(name)}>
      <div className="relative">
        <input className="input pr-10" type={visible ? 'text' : 'password'} autoComplete={autoComplete} {...form.bind(name)} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded text-muted hover:bg-stone hover:text-charcoal"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </Field>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className="form-error rounded-md border border-[#ecc9bb] border-l-[3px] border-l-terracotta bg-terracotta-soft px-3 py-2 text-[13px] text-[#8a2e08]">
      {message}
    </div>
  );
}
