import { AnimatePresence } from 'framer-motion';
import { Inbox, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFeed } from '../api/hooks.js';
import { FeedFilters } from '../components/console/FeedFilters.jsx';
import { FeedRow } from '../components/console/FeedRow.jsx';
import { Page } from '../components/layout/AppLayout.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { Select } from '../components/ui/Field.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDrawers } from '../context/DrawerContext.jsx';
import { useView } from '../context/ViewContext.jsx';
import { useDebounced } from '../hooks/useDebounced.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { DIET_TYPES } from '../lib/constants.js';
import { cx } from '../lib/cx.js';
import { SORT_OPTIONS } from '../lib/options.js';

const PAGE_SIZE = 30;
const csv = (v) => (v ? v.split(',') : []);

export default function Browse() {
  useDocumentTitle('Surplus feed');
  const { user } = useAuth();
  const { isNgoView } = useView();
  const drawers = useDrawers();
  const [params, setParams] = useSearchParams();
  const filters = {
    city: params.get('city') ?? '',
    group: params.get('group') ?? '',
    urgent: params.get('urgent') === 'true',
    diet: params.get('diet') ?? '',
    sort: params.get('sort') ?? 'expiring',
    page: Number(params.get('page')) || 1,
  };
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounced(search.trim(), 300);

  const update = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        if (!('page' in patch)) next.delete('page');
        return next;
      },
      { replace: true },
    );

  // Signed-in users start in their own city.
  useEffect(() => {
    if (user && !params.toString()) update({ city: user.city });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (q !== (params.get('q') ?? '')) update({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const { data, isPending, isFetching, error, refetch } = useFeed({
    q: params.get('q') ?? '',
    city: filters.city,
    group: filters.group,
    urgent: filters.urgent ? 'true' : '',
    diet: filters.diet,
    sort: filters.sort,
    page: filters.page,
    limit: PAGE_SIZE,
  });
  const anyFilter = Boolean(params.get('q') || filters.group || filters.urgent || filters.diet);
  const cities = [...new Set([...(data?.cities ?? []), ...(filters.city ? [filters.city] : [])])];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const toggleDiet = (v) => {
    const list = csv(filters.diet);
    update({ diet: (list.includes(v) ? list.filter((d) => d !== v) : [...list, v]).join(',') });
  };

  return (
    <Page>
      <PageHeader
        title="Surplus feed"
        description="Every live batch from restaurants, hotels, canteens and caterers, ordered by how soon it expires."
      />
      <div className="panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <FeedFilters search={search} onSearch={setSearch} group={filters.group} onGroup={(v) => update({ group: v })} urgent={filters.urgent} onUrgent={(v) => update({ urgent: v ? 'true' : '' })} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filters.city} onChange={(e) => update({ city: e.target.value })} aria-label="City" className="w-36">
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort" className="w-44">
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line-soft bg-stone/40 px-4 py-2">
          <span className="mr-1 text-[11.5px] font-semibold text-muted">Diet</span>
          {DIET_TYPES.map((d) => {
            const on = csv(filters.diet).includes(d.value);
            return (
              <button
                key={d.value}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDiet(d.value)}
                className={cx('h-7 rounded border px-2 transition-colors', on ? 'border-moss bg-moss-tint' : 'border-line bg-alabaster hover:bg-stone')}
              >
                <DietMark type={d.value} withLabel />
              </button>
            );
          })}
          <span className="mono ml-auto text-[11.5px] text-muted">
            {data ? `${data.total} batch${data.total === 1 ? '' : 'es'}${filters.city ? ` in ${filters.city}` : ''}` : ''}
          </span>
        </div>

        {isPending ? (
          <LoadingRows rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} className="m-4" />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={anyFilter ? SearchX : Inbox}
            title={anyFilter ? 'No batches match these filters' : 'Nothing to rescue right now'}
            compact
            action={
              anyFilter && (
                <Button
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setParams(filters.city ? { city: filters.city } : {}, { replace: true });
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          >
            {anyFilter ? 'Try another storage type, diet or city.' : 'New surplus is usually listed after lunch and dinner service.'}
          </EmptyState>
        ) : (
          <ul className={cx('transition-opacity', isFetching && 'opacity-70')}>
            <AnimatePresence initial={false}>
              {data.items.map((l) => (
                <FeedRow key={l.id} listing={l} onClaim={user && isNgoView ? drawers.openClaim : undefined} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
      {totalPages > 1 && (
        <nav className="mt-4 flex items-center justify-center gap-3 text-[13px]" aria-label="Pages">
          <Button size="sm" disabled={filters.page <= 1} onClick={() => update({ page: String(filters.page - 1) })}>
            Previous
          </Button>
          <span className="mono text-muted">
            {filters.page} / {totalPages}
          </span>
          <Button size="sm" disabled={filters.page >= totalPages} onClick={() => update({ page: String(filters.page + 1) })}>
            Next
          </Button>
        </nav>
      )}
    </Page>
  );
}
