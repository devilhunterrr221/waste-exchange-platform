import { Search, Timer, X } from 'lucide-react';
import { FEED_GROUPS } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { Segmented } from '../ui/Tabs.jsx';

export const GROUP_OPTIONS = [{ value: '', label: 'All' }, ...FEED_GROUPS.map(({ value, label }) => ({ value, label }))];

/** Search, storage-type chips and the "Expiring < 2 hrs" toggle for a surplus feed. */
export function FeedFilters({ search, onSearch, group, onGroup, urgent, onUrgent, placeholder = 'Search dishes, donors, areas or #SP-id' }) {
  return (
    <div className="feed-filters flex flex-col gap-2">
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label="Search batches"
          className="input pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button type="button" onClick={() => onSearch('')} aria-label="Clear search" className="absolute top-1/2 right-2 -translate-y-1/2 text-faint hover:text-charcoal">
            <X size={15} />
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        <Segmented options={GROUP_OPTIONS} value={group} onChange={onGroup} label="Storage type" size="sm" />
        <button
          type="button"
          aria-pressed={urgent}
          onClick={() => onUrgent(!urgent)}
          className={cx(
            'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors',
            urgent ? 'border-terracotta bg-terracotta text-white' : 'border-line bg-alabaster text-terracotta hover:bg-terracotta-soft',
          )}
        >
          <Timer size={13} aria-hidden />
          Expiring &lt; 2 hrs
        </button>
      </div>
    </div>
  );
}
