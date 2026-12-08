import { TriangleAlert } from 'lucide-react';
import { Component } from 'react';

/** Catches render errors (and failed lazy page loads) so one broken page never blanks the whole app. */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunkFailed = /dynamically imported module|Failed to fetch/i.test(this.state.error.message);
    return (
      <div className="container page crash" role="alert">
        <TriangleAlert size={26} strokeWidth={1.75} className="crash__icon" aria-hidden />
        <h1 className="page-title">{chunkFailed ? 'Spareplate was updated' : 'Something went wrong on this page'}</h1>
        <p className="muted">
          {chunkFailed
            ? 'Reload to get the latest version. Nothing you saved has been lost.'
            : 'Reloading usually fixes this. Anything you already saved is safe.'}
        </p>
        <div className="action-row">
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            Reload page
          </button>
          <a href="/" className="btn btn--secondary">
            Go to home page
          </a>
        </div>
      </div>
    );
  }
}
