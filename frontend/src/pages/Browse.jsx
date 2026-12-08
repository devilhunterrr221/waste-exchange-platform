import { Inbox, Search, SearchX, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DIET_TYPES, FOOD_CATEGORIES } from '../lib/constants.js';
import { useBrowseListings } from '../api/hooks.js';
import { ListingRow } from '../components/listings/ListingRow.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { cx } from '../lib/cx.js';
import { PICKUP_WITHIN_OPTIONS, SORT_OPTIONS } from '../lib/options.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 20;
const FILTER_KEYS = ['q', 'city', 'diet', 'category', 'within'];

const csv = (value) => (value ? value.split(',') : []);
const toggleIn = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

function CheckboxGroup({ legend, options, selected, onToggle, renderLabel }) {
  return (
    <fieldset className="filter-group">
      <legend className="filter-group__title">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="check">
          <input type="checkbox" checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} />
          {renderLabel ? renderLabel(o) : o.label}
        </label>
      ))}
    </fieldset>
  );
}

export default function Browse() {
  useDocumentTitle('Available food');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filters = {
    q: params.get('q') ?? '',
    city: params.get('city') ?? '',
    diet: params.get('diet') ?? '',
    category: params.get('category') ?? '',
    within: params.get('within') ?? '',
    sort: params.get('sort') ?? 'expiring',
    page: Number(params.get('page')) || 1,
  };
  const [search, setSearch] = useState(filters.q);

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

  // Receivers start with their own city selected.
  useEffect(() => {
    if (user?.role === 'receiver' && !params.has('city') && !params.toString()) update({ city: user.city });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounce typing into the search box.
  useEffect(() => {
    if (search === filters.q) return undefined;
    const t = setTimeout(() => update({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, isPending, isFetching, error, refetch } = useBrowseListings({ ...filters, limit: PAGE_SIZE });

  const activeFilterCount = FILTER_KEYS.filter((k) => k !== 'q' && filters[k]).length;
  const hasFilters = FILTER_KEYS.some((k) => filters[k]);
  const clearFilters = () => {
    setSearch('');
    setParams(filters.sort !== 'expiring' ? { sort: filters.sort } : {}, { replace: true });
  };

  const cities = [...new Set([...(data?.cities ?? []), ...(filters.city ? [filters.city] : [])])];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="container page">
      <PageHeader
        title="Available food"
        description="Surplus food from restaurants, hotels, canteens and caterers, sorted by when pickup closes."
      />

      <div className="browse-layout">
        <aside className={cx('filters', filtersOpen && 'is-open')} aria-label="Filters">
          <div className="filter-group">
            <label className="filter-group__title" htmlFor="city">
              City
            </label>
            <select id="city" className="select" value={filters.city} onChange={(e) => update({ city: e.target.value })}>
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="filter-group">
            <legend className="filter-group__title">Pickup closes</legend>
            {PICKUP_WITHIN_OPTIONS.map((o) => (
              <label key={o.value} className="check">
                <input
                  type="radio"
                  name="within"
                  checked={filters.within === o.value}
                  onChange={() => update({ within: o.value })}
                />
                {o.label}
              </label>
            ))}
          </fieldset>

          <CheckboxGroup
            legend="Food type"
            options={DIET_TYPES}
            selected={csv(filters.diet)}
            onToggle={(v) => update({ diet: toggleIn(csv(filters.diet), v).join(',') })}
            renderLabel={(o) => <DietMark type={o.value} withLabel />}
          />

          <CheckboxGroup
            legend="Category"
            options={FOOD_CATEGORIES}
            selected={csv(filters.category)}
            onToggle={(v) => update({ category: toggleIn(csv(filters.category), v).join(',') })}
          />

          {hasFilters && (
            <button type="button" className="link-button" onClick={clearFilters}>
              Clear all filters
            </button>
          )}
        </aside>

        <section className="browse-results">
          <div className="results-toolbar">
            <div className="search-input">
              <Search size={16} aria-hidden />
              <input
                type="search"
                className="input"
                placeholder="Search dishes, ingredients or areas"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search listings"
              />
            </div>
            <Button
              className="show-mobile"
              icon={SlidersHorizontal}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
            >
              Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
            </Button>
            <select
              className="select results-toolbar__sort"
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
              aria-label="Sort listings"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {data && (
            <p className="results-count">
              {data.total === 1 ? '1 listing' : `${data.total} listings`}
              {filters.city && ` in ${filters.city}`}
            </p>
          )}

          {isPending ? (
            <LoadingRows rows={6} />
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : data.items.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="No food matches these filters"
                action={<Button onClick={clearFilters}>Clear filters</Button>}
              >
                Try another city or a longer pickup window.
              </EmptyState>
            ) : (
              <EmptyState icon={Inbox} title="Nothing is available right now">
                New surplus is usually listed after lunch and dinner service. Check back later today.
              </EmptyState>
            )
          ) : (
            <>
              <ul className={cx('listing-list', isFetching && 'is-refreshing')}>
                {data.items.map((listing) => (
                  <ListingRow key={listing.id} listing={listing} />
                ))}
              </ul>
              {totalPages > 1 && (
                <nav className="pagination" aria-label="Pages">
                  <Button size="sm" disabled={filters.page <= 1} onClick={() => update({ page: String(filters.page - 1) })}>
                    Previous
                  </Button>
                  <span>
                    Page {filters.page} of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    disabled={filters.page >= totalPages}
                    onClick={() => update({ page: String(filters.page + 1) })}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
