import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../../lib/cx.js';

export function Field({ label, htmlFor, hint, error, optional, className, children }) {
  return (
    <div className={cx('field', className)}>
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
          {optional && <span className="field__optional">optional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="field__error" id={`${htmlFor}-error`}>
          {error}
        </p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}

/** A labelled input, select or textarea bound to a useForm() instance. */
export function FormField({ form, name, label, hint, optional, as = 'input', className, children, suffix, ...inputProps }) {
  const bound = form.bind(name);
  let control;
  if (as === 'select') {
    control = (
      <select className="select" {...bound} {...inputProps}>
        {children}
      </select>
    );
  } else if (as === 'textarea') {
    control = <textarea className="textarea" {...bound} {...inputProps} />;
  } else {
    control = <input className="input" {...bound} {...inputProps} />;
  }

  return (
    <Field label={label} htmlFor={name} hint={hint} error={form.error(name)} optional={optional} className={className}>
      {suffix ? (
        <div className="input-group">
          {control}
          <span className="input-group__suffix">{suffix}</span>
        </div>
      ) : (
        control
      )}
    </Field>
  );
}

/** Password input with a show/hide toggle, bound to a useForm() instance. */
export function PasswordField({ form, name, label, hint, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} htmlFor={name} hint={hint} error={form.error(name)}>
      <div className="password-input">
        <input className="input" type={visible ? 'text' : 'password'} autoComplete={autoComplete} {...form.bind(name)} />
        <button
          type="button"
          className="icon-button password-input__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </Field>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="form-error" role="alert">
      {message}
    </div>
  );
}
