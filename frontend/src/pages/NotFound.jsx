import { ButtonLink } from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle('Page not found');
  const { user } = useAuth();
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-2.5 px-4 pt-20 pb-16">
      <p className="mono text-[12px] font-semibold text-muted">404</p>
      <h1 className="text-[24px] font-bold tracking-[-0.01em]">This page does not exist</h1>
      <p className="text-muted">The link may be old, or the batch may have been removed.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonLink to={user ? '/console' : '/'} variant="primary">
          {user ? 'Back to console' : 'Go to home page'}
        </ButtonLink>
        <ButtonLink to="/browse">Surplus feed</ButtonLink>
      </div>
    </div>
  );
}
