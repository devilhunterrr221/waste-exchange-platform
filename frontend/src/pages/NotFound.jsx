import { ButtonLink } from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle('Page not found');
  const { user } = useAuth();
  return (
    <div className="container page not-found">
      <p className="eyebrow">404</p>
      <h1 className="page-title">This page does not exist</h1>
      <p className="muted">The link may be old, or the listing may have been removed.</p>
      <div className="action-row">
        <ButtonLink to={user ? '/overview' : '/'} variant="primary">
          {user ? 'Go to overview' : 'Go to home page'}
        </ButtonLink>
        <ButtonLink to="/browse">Browse available food</ButtonLink>
      </div>
    </div>
  );
}
