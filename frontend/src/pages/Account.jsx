import { Check, HandHeart, Store } from 'lucide-react';
import { useState } from 'react';
import { LocationPicker } from '../components/drawers/LocationPicker.jsx';
import { Page } from '../components/layout/AppLayout.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Field, FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { ORG_TYPES, ROLE_VIEW_LABELS, cityCenter } from '../lib/constants.js';
import { cx } from '../lib/cx.js';
import { CITY_SUGGESTIONS } from '../lib/options.js';

function SettingsSection({ title, description, children, onSubmit }) {
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 border-t border-line py-6 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8">
      <div>
        <h2 className="text-[14px] font-bold">{title}</h2>
        {description && <p className="mt-1 text-[12.5px] text-muted">{description}</p>}
      </div>
      <div className="panel flex flex-col gap-4 p-5">{children}</div>
    </form>
  );
}

const ROLE_CHOICES = [
  { value: 'donor', icon: Store, text: 'List surplus food from our kitchen' },
  { value: 'receiver', icon: HandHeart, text: 'Claim food and dispatch couriers' },
];

function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const form = useForm({
    name: user.name,
    phone: user.phone,
    city: user.city,
    area: user.area,
    address: user.address,
    location: user.location,
    roles: user.roles,
    organization: { ...user.organization },
  });
  const { roles } = form.values;
  const orgTypes = roles.flatMap((r) => ORG_TYPES[r]);

  const toggleRole = (value) => {
    const next = roles.includes(value) ? roles.filter((r) => r !== value) : [...roles, value];
    if (next.length) form.setValue('roles', next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await updateProfile(form.values);
      toast.success('Organisation profile saved');
    } catch (err) {
      setFormError(form.applyApiError(err) ? 'Please correct the highlighted fields.' : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection title="Organisation" description={`Shown on batches and claims. Signed in as ${user.email}.`} onSubmit={submit}>
      <FormError message={formError} />
      <Field label="Views on Spare Plate" hint="Food-rescue hubs can use both; switch between them with the pill in the top bar.">
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_CHOICES.map(({ value, icon: Icon, text }) => {
            const on = roles.includes(value);
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                onClick={() => toggleRole(value)}
                className={cx('flex items-start gap-2.5 rounded-md border p-3 text-left transition-colors', on ? 'border-moss bg-moss-tint' : 'border-line bg-alabaster hover:bg-stone/60')}
              >
                <span className={cx('mt-0.5 grid size-4 shrink-0 place-items-center rounded border', on ? 'border-moss bg-moss text-white' : 'border-line')}>{on && <Check size={11} />}</span>
                <span>
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Icon size={14} aria-hidden /> {ROLE_VIEW_LABELS[value]}
                  </span>
                  <span className="text-[12px] text-muted">{text}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField form={form} name="organization.name" label="Organisation name" />
        <FormField form={form} name="organization.type" label="Type" as="select">
          <option value="">Select type</option>
          {orgTypes.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </FormField>
        <FormField form={form} name="name" label="Contact person" />
        <FormField form={form} name="phone" label="Phone" type="tel" />
        <FormField form={form} name="city" label="City" list="account-cities" />
        <FormField form={form} name="area" label="Area / locality" optional />
      </div>
      <datalist id="account-cities">
        {CITY_SUGGESTIONS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <FormField form={form} name="address" label="Address" optional hint="Pre-fills new batches and is your NGO drop-off centre." />
      <Field label="Map location" hint="Used for pickup pins, drop-off centres, courier routes and ETAs.">
        <LocationPicker value={form.values.location} fallback={cityCenter(form.values.city)} onChange={(p) => form.setValue('location', p)} />
      </Field>
      <div>
        <Button type="submit" variant="primary" loading={saving}>
          Save profile
        </Button>
      </div>
    </SettingsSection>
  );
}

function PasswordForm() {
  const { changePassword } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const form = useForm({ currentPassword: '', newPassword: '' });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await changePassword(form.values);
      form.setValues({ currentPassword: '', newPassword: '' });
      toast.success('Password changed');
    } catch (err) {
      if (!form.applyApiError(err)) toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsSection title="Password" description="Use at least 8 characters." onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordField form={form} name="currentPassword" label="Current password" autoComplete="current-password" />
        <PasswordField form={form} name="newPassword" label="New password" autoComplete="new-password" />
      </div>
      <div>
        <Button type="submit" loading={saving}>
          Change password
        </Button>
      </div>
    </SettingsSection>
  );
}

export default function Account() {
  useDocumentTitle('Account settings');
  return (
    <Page narrow>
      <PageHeader title="Account settings" />
      <ProfileForm />
      <PasswordForm />
    </Page>
  );
}
