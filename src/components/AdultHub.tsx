import React, { useMemo } from 'react';
import { Lock, Play, ShieldCheck } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { PaginatedGrid } from './PaginatedGrid';
import { AutoLoadSentinel } from './AutoLoadSentinel';
import { ratingDisplayLabel } from '../utils/ratings';
import { getAdultSection, type AdultSectionId } from '../utils/adult';

interface AdultHubProps {
  items: MediaItem[];
  unlocked: boolean;
  loading?: boolean;
  error?: string | null;
  hasMore?: boolean;
  onUnlock: () => void;
  onSelect: (item: MediaItem) => void;
  onLoadMore?: () => void;
}

const SECTION_DEFINITIONS: ReadonlyArray<{
  id: AdultSectionId;
  title: string;
  emptyLabel: string;
}> = [
  { id: 'movies', title: 'Movies', emptyLabel: 'No movies on the loaded 18+ pages.' },
  { id: 'series', title: 'Series', emptyLabel: 'No series on the loaded 18+ pages.' },
  { id: 'anime', title: 'Anime', emptyLabel: 'No anime on the loaded 18+ pages.' },
  {
    id: 'other',
    title: 'Other Mature',
    emptyLabel: 'No source-tagged adult/mature/other genres on the loaded pages.',
  },
];

const AdultCard: React.FC<{ item: MediaItem; onSelect: (item: MediaItem) => void }> = ({
  item,
  onSelect,
}) => (
  <button
    type="button"
    onClick={() => onSelect(item)}
    className="group overflow-hidden rounded-xl border border-white/10 bg-[#1b1b1b] text-left transition hover:border-red-400/50 hover:ring-1 hover:ring-red-400/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-300"
  >
    <div className="relative aspect-[2/3] w-full">
      <PosterArt item={item} variant="poster" className="h-full w-full" />
      <span className="absolute left-2 top-2 rounded bg-black/80 px-2 py-1 text-[10px] font-black text-red-200">
        {ratingDisplayLabel(item)}
      </span>
    </div>
    <div className="p-3">
      <h3 className="line-clamp-1 text-sm font-bold text-white">{item.title}</h3>
      <p className="mt-1 line-clamp-1 text-[11px] text-white/50">
        {item.type === 'anime' ? 'Anime' : item.type === 'series' ? 'TV series' : 'Movie'} · {item.year || 'TBA'}
      </p>
      <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-white/75">
        <Play className="h-3.5 w-3.5" /> Details & sources
      </span>
    </div>
  </button>
);

const AdultSection: React.FC<{
  id: AdultSectionId;
  title: string;
  items: MediaItem[];
  emptyLabel: string;
  onSelect: (item: MediaItem) => void;
}> = ({ id, title, items, emptyLabel, onSelect }) => (
  <section data-adult-section={id} aria-labelledby={`adult-section-${id}`}>
    <div className="flex items-end justify-between gap-3 border-b border-white/10 pb-3">
      <h2 id={`adult-section-${id}`} className="text-xl font-bold text-white sm:text-2xl">
        {title}
      </h2>
      <span className="text-xs font-semibold text-white/45">{items.length} loaded</span>
    </div>
    {items.length > 0 ? (
      <PaginatedGrid
        items={items}
        pageSize={60}
        className="mt-4"
        renderItem={(item) => <AdultCard item={item} onSelect={onSelect} />}
      />
    ) : (
      <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-white/45">
        {emptyLabel}
      </p>
    )}
  </section>
);

const LoadControls: React.FC<{
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  onLoadMore?: () => void;
  className?: string;
}> = ({ loading, error, hasMore, onLoadMore, className = '' }) => {
  if (!onLoadMore || (!hasMore && !error)) return null;
  return (
    <div className={className}>
      <AutoLoadSentinel
        enabled={hasMore && !error}
        loading={loading}
        onLoadMore={onLoadMore}
        className="h-px w-full"
      />
      {error ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="rounded-xl border border-white/20 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10"
        >
          Retry Adult Metadata
        </button>
      ) : loading ? (
        <p className="text-xs text-white/45">Loading more metadata automatically…</p>
      ) : (
        <p className="text-xs text-white/35">More titles load automatically as you scroll.</p>
      )}
    </div>
  );
};

export const AdultHub: React.FC<AdultHubProps> = ({
  items,
  unlocked,
  loading = false,
  error = null,
  hasMore = false,
  onUnlock,
  onSelect,
  onLoadMore,
}) => {
  const sections = useMemo(() => {
    const grouped: Record<AdultSectionId, MediaItem[]> = {
      movies: [],
      series: [],
      anime: [],
      other: [],
    };
    items.forEach((item) => grouped[getAdultSection(item)].push(item));
    return SECTION_DEFINITIONS.map((definition) => ({
      ...definition,
      items: grouped[definition.id],
    }));
  }, [items]);

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-3xl flex-col items-center justify-center px-6 pt-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-red-500/25 bg-red-500/10 text-red-300">
          <Lock className="h-7 w-7" />
        </div>
        <p className="mt-6 text-xs font-black uppercase tracking-[0.25em] text-red-300">18+ Only</p>
        <h1 className="mt-2 font-display text-4xl font-black text-white sm:text-5xl">Adult Movies, Series & Anime</h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/60">
          NC-17, TV-MA, and explicitly 18+ titles are hidden from the regular catalog. Verified R-rated
          titles are available in the 17+ tier instead. Unlock this section with an adult profile, age
          confirmation, and your AintFlix password.
        </p>
        <button
          type="button"
          onClick={onUnlock}
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-red-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-400"
        >
          <ShieldCheck className="h-5 w-5" /> Unlock 18+ Access
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1600px] px-4 pb-16 pt-24 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.22em] text-red-300">18+ Only</p>
          <h1 className="mt-1 font-display text-3xl font-black text-white sm:text-4xl">18+ Movies, Series & Anime</h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-white/50">
            Non-explicit mature metadata from TMDB and AniList, organized by type and source-provided
            mature genres. Playback availability depends on the selected provider.
          </p>
        </div>
        <span className="rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-200">
          {items.length} loaded
        </span>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100">
          {error}
        </p>
      )}

      {items.length > 0 ? (
        <div className="mt-6 space-y-8">
          {sections.map((section) => (
            <AdultSection
              key={section.id}
              id={section.id}
              title={section.title}
              items={section.items}
              emptyLabel={section.emptyLabel}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-white/25" />
          <h2 className="mt-3 text-lg font-bold text-white">
            {loading ? 'Verifying adult metadata…' : 'No mature titles on these pages yet'}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-white/50">
            {loading
              ? 'Checking TMDB certifications and AniList 18+ flags before adding titles to this section.'
              : 'TMDB list responses often omit certifications. Open a title to load its real rating. More metadata loads automatically as you scroll.'}
          </p>
          <LoadControls
            loading={loading}
            error={error}
            hasMore={hasMore}
            onLoadMore={onLoadMore}
            className="mt-5"
          />
        </div>
      )}

      {items.length > 0 && (
        <LoadControls
          loading={loading}
          error={error}
          hasMore={hasMore}
          onLoadMore={onLoadMore}
          className="mt-8 text-center"
        />
      )}
    </main>
  );
};
