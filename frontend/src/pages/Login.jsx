import { LogIn } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { FormError, FormField, PasswordField } from '../components/ui/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';

const DEMO_PASSWORD = 'spareplate123';
const DEMO_ACCOUNTS = [
  { role: 'Food provider', org: 'Saffron Courtyard Banquets', email: 'rohan@saffroncourtyard.example' },
  { role: 'Receiver', org: 'Roti Seva Foundation', email: 'meera@rotiseva.example' },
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
      navigate(location.state?.from ?? '/overview', { replace: true });
    } catch (err) {
      if (!form.applyApiError(err)) setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page container">
      <div className="auth-panel">
        <h1 className="page-title">Sign in</h1>
        <p className="muted">Manage your listings, requests and pickups.</p>

        <form
          className="stack"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            signIn(form.values);
          }}
        >
          <FormError message={formError} />
          <FormField form={form} name="email" label="Email" type="email" autoComplete="email" required />
          <PasswordField form={form} name="password" label="Password" autoComplete="current-password" />
          <Button type="submit" variant="primary" block icon={LogIn} loading={submitting}>
            Sign in
          </Button>
        </form>

        <p className="auth-panel__switch">
          New to Spareplate? <Link to="/register">Create an account</Link>
        </p>
      </div>

      <div className="demo-accounts">
        <p className="demo-accounts__title">Exploring the demo? Sign in as one of these sample organisations.</p>
        <ul>
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email}>
              <div>
                <strong>{account.org}</strong>
                <span>
                  {account.role} · {account.email}
                </span>
              </div>
              <Button
                size="sm"
                disabled={submitting}
                onClick={() => signIn({ email: account.email, password: DEMO_PASSWORD })}
              >
                Sign in
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
