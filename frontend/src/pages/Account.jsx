import { useState } from 'react';
import { ORG_TYPES } from '../lib/constants.js';
import { Button } from '../components/ui/Button.jsx';
import { FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { CITY_SUGGESTIONS } from '../lib/options.js';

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
    organization: { ...user.organization },
  });
  const isDonor = user.role === 'donor';

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await updateProfile(form.values);
      toast.success('Profile saved');
    } catch (err) {
      if (!form.applyApiError(err)) setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form-section" onSubmit={submit} noValidate>
      <div className="form-section__intro">
        <h2>Organisation</h2>
        <p>
          Shown to {isDonor ? 'receivers' : 'donors'} on listings and requests. Signed in as {user.email}.
        </p>
      </div>
      <div className="form-section__fields">
        <FormError message={formError} />
        <div className="form-grid">
          <FormField form={form} name="organization.name" label="Organisation name" />
          <FormField form={form} name="organization.type" label="Type" as="select">
            {ORG_TYPES[user.role].map((o) => (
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
        <FormField
          form={form}
          name="address"
          label={isDonor ? 'Default pickup address' : 'Address'}
          optional
          hint={isDonor ? 'Used to pre-fill new listings.' : undefined}
        />
        <div>
          <Button type="submit" variant="primary" loading={saving}>
            Save profile
          </Button>
        </div>
      </div>
    </form>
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
    <form className="form-section" onSubmit={submit} noValidate>
      <div className="form-section__intro">
        <h2>Password</h2>
        <p>Use at least 8 characters.</p>
      </div>
      <div className="form-section__fields">
        <div className="form-grid">
          <PasswordField form={form} name="currentPassword" label="Current password" autoComplete="current-password" />
          <PasswordField form={form} name="newPassword" label="New password" autoComplete="new-password" />
        </div>
        <div>
          <Button type="submit" loading={saving}>
            Change password
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function Account() {
  useDocumentTitle('Account settings');
  return (
    <div className="container page page--narrow">
      <PageHeader title="Account settings" />
      <div className="form-sections">
        <ProfileForm />
        <PasswordForm />
      </div>
    </div>
  );
}
