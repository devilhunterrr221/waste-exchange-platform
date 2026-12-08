import { useEffect } from 'react';

// The tab title is "<page> · Spareplate", prefixed with a count of items needing action, e.g. "(3) Requests · Spareplate".
let pageTitle = '';
let badge = 0;

function render() {
  const base = pageTitle ? `${pageTitle} · Spareplate` : 'Spareplate · Surplus food exchange';
  document.title = badge > 0 ? `(${badge}) ${base}` : base;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    pageTitle = title ?? '';
    render();
  }, [title]);
}

export function useTitleBadge(count) {
  useEffect(() => {
    badge = count ?? 0;
    render();
    return () => {
      badge = 0;
      render();
    };
  }, [count]);
}
