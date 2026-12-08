import { Link } from 'react-router-dom';

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="Spareplate home">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden>
        <rect width="32" height="32" rx="7" fill="var(--brand)" />
        <circle cx="16" cy="16" r="9" fill="none" stroke="#f7f4ec" strokeWidth="2.4" />
        <path d="M16 9.5c3.2 1.6 4.4 4.6 3.2 7.8-2.9-.4-5-2.7-5-5.6 0-.8.6-1.6 1.8-2.2z" fill="#e3a679" />
      </svg>
      <span className="logo__word">Spareplate</span>
    </Link>
  );
}
