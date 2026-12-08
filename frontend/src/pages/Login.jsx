import { LogIn } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const DEMO_PASSWORD = 'spareplate123';
const DEMO_ACCOUNTS = [
  { role: 'Donor View', org: 'Saffron Courtyard Banquets', email: 'rohan@saffroncourtyard.example' },
  { role: 'NGO Dispatch Hub', org: 'Roti Seva Foundation', email: 'meera@rotiseva.example' },
  { role: 'Both views', org: 'Annapurna Food Rescue Hub', email: 'dispatch@annapurnahub.example' },
];

export default function Login() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const form = useForm({ email: '', password: '' });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const signIn = async (credentials) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await login(credentials);
      navigate(location.state?.from ?? '/console', { replace: true });
    } catch (err) {
      if (!form.applyApiError(err)) setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 px-4 py-12">
      <div className="panel p-6 sm:p-7">
        <h1 className="text-[22px] font-bold tracking-[-0.01em]">Sign in</h1>
        <p className="mt-1 mb-6 text-[13.5px] text-muted">Your batches, claims and dispatch console.</p>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            signIn(form.values);
          }}
        >
          <FormError message={formError} />
          <FormField form={form} name="email" label="Email" type="email" autoComplete="email" />
          <PasswordField form={form} name="password" label="Password" autoComplete="current-password" />
          <Button type="submit" variant="primary" block icon={LogIn} loading={submitting} className="h-10">
            Sign in
          </Button>
        </form>
        <p className="mt-5 text-center text-[13px] text-muted">
          New to Spare Plate?{' '}
          <Link to="/register" className="font-semibold text-moss-2 hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      <div className="demo-accounts">
        <p className="mb-2 text-[13px] text-ink">Exploring the demo? Sign in as a sample organisation.</p>
        <ul className="divide-y divide-line-soft overflow-hidden rounded-lg border border-line bg-stone/50">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.email} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{a.org}</p>
                <p className="mono truncate text-[11px] text-muted">
                  {a.role} · {a.email}
                </p>
              </div>
              <Button size="sm" disabled={submitting} onClick={() => signIn({ email: a.email, password: DEMO_PASSWORD })}>
                Sign in
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
