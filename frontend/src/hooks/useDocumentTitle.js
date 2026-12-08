import { useEffect } from 'react';

// The tab title is "<page> · Spare Plate", prefixed with a count of items needing action, e.g. "(3) Requests · Spare Plate".
let pageTitle = '';
let badge = 0;

function render() {
  const base = pageTitle ? `${pageTitle} · Spare Plate` : 'Spare Plate · Surplus food rescue';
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
