import { Check, HandHeart, Store } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { ORG_TYPES } from '../lib/constants.js';
import { cx } from '../lib/cx.js';
import { CITY_SUGGESTIONS } from '../lib/options.js';

const ROLE_OPTIONS = [
  { value: 'donor', icon: Store, title: 'We have surplus food', body: 'Restaurants, hotels, canteens, caterers, bakeries and event organizers.' },
  { value: 'receiver', icon: HandHeart, title: 'We run NGO dispatch', body: 'NGOs, shelters, community kitchens, food banks and volunteers who collect food.' },
];

export default function Register() {
  useDocumentTitle('Create account');
  const [params] = useSearchParams();
  const initialRole = ['donor', 'receiver'].includes(params.get('role')) ? [params.get('role')] : [];
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm({
    roles: initialRole,
    organization: { name: '', type: '' },
    name: '',
    email: '',
    phone: '',
    password: '',
    city: '',
    area: '',
    address: '',
  });
  const { roles } = form.values;
  const orgTypes = roles.flatMap((r) => ORG_TYPES[r]);
  const donates = roles.includes('donor');

  const toggleRole = (value) => {
    const next = roles.includes(value) ? roles.filter((r) => r !== value) : [...roles, value];
    form.setValue('roles', next);
    if (!next.flatMap((r) => ORG_TYPES[r]).some((t) => t.value === form.values.organization.type)) form.setValue('organization.type', '');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!roles.length) {
      setFormError('Choose how your organisation will use Spare Plate.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await register(form.values);
      navigate('/console', { replace: true });
    } catch (err) {
      setFormError(form.applyApiError(err) ? 'Please correct the highlighted fields.' : err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="panel p-6 sm:p-8">
        <h1 className="text-[22px] font-bold tracking-[-0.01em]">Create your organisation’s account</h1>
        <p className="mt-1 mb-6 text-[13.5px] text-muted">One account per kitchen or NGO. Food-rescue hubs can choose both.</p>

        <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
          <fieldset>
            <legend className="label mb-2">How will you use Spare Plate?</legend>
            <div className="role-picker grid gap-2.5 sm:grid-cols-2">
              {ROLE_OPTIONS.map(({ value, icon: Icon, title, body }) => {
                const on = roles.includes(value);
                return (
                  <label
                    key={value}
                    className={cx(
                      'role-option relative flex cursor-pointer flex-col gap-1 rounded-lg border p-3.5 transition-colors',
                      on ? 'border-moss bg-moss-tint ring-1 ring-moss' : 'border-line bg-alabaster hover:bg-stone/50',
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleRole(value)} />
                    <span className="flex items-center justify-between">
                      <Icon size={19} className="text-moss-2" aria-hidden />
                      <span className={cx('grid size-5 place-items-center rounded border', on ? 'border-moss bg-moss text-white' : 'border-line bg-alabaster')}>
                        {on && <Check size={13} aria-hidden />}
                      </span>
                    </span>
                    <span className="text-[13.5px] font-semibold text-charcoal">{title}</span>
                    <span className="text-[12px] text-muted">{body}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <FormError message={formError} />

          {roles.length > 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField form={form} name="organization.name" label="Organisation name" placeholder={donates ? 'e.g. Hotel Shreyas' : 'e.g. Roti Seva Foundation'} autoComplete="organization" />
                <FormField form={form} name="organization.type" label="Type" as="select">
                  <option value="">Select type</option>
                  {orgTypes.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </FormField>
                <FormField form={form} name="name" label="Contact person" autoComplete="name" />
                <FormField form={form} name="phone" label="Phone" type="tel" autoComplete="tel" placeholder="+91 98xxx xxxxx" />
                <FormField form={form} name="email" label="Email" type="email" autoComplete="email" />
                <PasswordField form={form} name="password" label="Password" autoComplete="new-password" hint="At least 8 characters" />
                <FormField form={form} name="city" label="City" list="city-suggestions" autoComplete="address-level2" hint="Your feed and map start here" />
                <FormField form={form} name="area" label="Area / locality" optional placeholder="e.g. Kothrud" />
              </div>
              <datalist id="city-suggestions">
                {CITY_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <FormField
                form={form}
                name="address"
                label={donates ? 'Kitchen / pickup address' : 'Drop-off centre address'}
                optional
                hint="You can pin the exact location on the map in Account settings."
                autoComplete="street-address"
              />
              <Button type="submit" variant="primary" block loading={submitting} className="h-10">
                Create account
              </Button>
            </>
          )}
        </form>

        <p className="mt-6 text-center text-[13px] text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-moss-2 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
