import { ChefHat, HandHeart } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ORG_TYPES } from '../lib/constants.js';
import { Button } from '../components/ui/Button.jsx';
import { FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { cx } from '../lib/cx.js';
import { CITY_SUGGESTIONS } from '../lib/options.js';

const ROLE_OPTIONS = [
  {
    value: 'donor',
    icon: ChefHat,
    title: 'I have surplus food',
    body: 'Restaurants, hotels, canteens, caterers, bakeries and event organizers.',
  },
  {
    value: 'receiver',
    icon: HandHeart,
    title: 'I collect food for others',
    body: 'NGOs, shelters, community kitchens, food banks and volunteers.',
  },
];

export default function Register() {
  useDocumentTitle('Create account');
  const [params] = useSearchParams();
  const initialRole = params.get('role') === 'receiver' ? 'receiver' : params.get('role') === 'donor' ? 'donor' : '';
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm({
    role: initialRole,
    organization: { name: '', type: '' },
    name: '',
    email: '',
    phone: '',
    password: '',
    city: '',
    area: '',
    address: '',
  });
  const { role } = form.values;
  const isDonor = role === 'donor';

  const chooseRole = (value) => {
    form.setValue('role', value);
    form.setValue('organization.type', '');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!role) {
      setFormError('Choose how you will use Spareplate.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await register(form.values);
      navigate(isDonor ? '/listings/new' : '/browse', { replace: true });
    } catch (err) {
      if (!form.applyApiError(err)) setFormError(err.message);
      else setFormError('Please correct the highlighted fields.');
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page auth-page--wide container">
      <div className="auth-panel">
        <h1 className="page-title">Create your account</h1>
        <p className="muted">One account per organisation. Volunteers can register as individuals.</p>

        <form className="stack" onSubmit={submit} noValidate>
          <fieldset className="role-picker">
            <legend className="field__label">How will you use Spareplate?</legend>
            <div className="role-picker__options">
              {ROLE_OPTIONS.map(({ value, icon: Icon, title, body }) => (
                <label key={value} className={cx('role-option', role === value && 'is-selected')}>
                  <input type="radio" name="role" value={value} checked={role === value} onChange={() => chooseRole(value)} />
                  <Icon size={22} strokeWidth={1.75} aria-hidden />
                  <span className="role-option__title">{title}</span>
                  <span className="role-option__body">{body}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormError message={formError} />

          {role && (
            <>
              <div className="form-grid">
                <FormField
                  form={form}
                  name="organization.name"
                  label={role === 'receiver' ? 'Organisation or your name' : 'Business name'}
                  placeholder={isDonor ? 'e.g. Hotel Shreyas' : 'e.g. Roti Seva Foundation'}
                  autoComplete="organization"
                />
                <FormField form={form} name="organization.type" label="Type" as="select">
                  <option value="">Select type</option>
                  {ORG_TYPES[role].map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </FormField>
                <FormField form={form} name="name" label="Contact person" autoComplete="name" />
                <FormField form={form} name="phone" label="Phone" type="tel" autoComplete="tel" placeholder="+91 98xxx xxxxx" />
                <FormField form={form} name="email" label="Email" type="email" autoComplete="email" />
                <PasswordField
                  form={form}
                  name="password"
                  label="Password"
                  autoComplete="new-password"
                  hint="At least 8 characters"
                />
                <FormField form={form} name="city" label="City" list="city-suggestions" autoComplete="address-level2" />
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
                label={isDonor ? 'Default pickup address' : 'Address'}
                optional
                hint={isDonor ? 'Pre-filled on new listings. You can change it per listing.' : undefined}
                autoComplete="street-address"
              />
              <Button type="submit" variant="primary" block loading={submitting}>
                Create account
              </Button>
            </>
          )}
        </form>

        <p className="auth-panel__switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
