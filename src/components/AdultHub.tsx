import React from 'react';
import { Lock, Play, ShieldCheck } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';

function adultRatingLabel(item: MediaItem): string {
  const certifiedMature =
    item.ratingVerified && (item.rating === 'R' || item.rating === 'NC-17' || item.rating === 'TV-MA');
  if (item.isAdult && !certifiedMature) return `18+ flag · ${item.rating}`;
  return item.rating;
}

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
  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-3xl flex-col items-center justify-center px-6 pt-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-red-500/25 bg-red-500/10 text-red-300">
          <Lock className="h-7 w-7" />
        </div>
        <p className="mt-6 text-xs font-black uppercase tracking-[0.25em] text-red-300">18+ Only</p>
        <h1 className="mt-2 font-display text-4xl font-black text-white sm:text-5xl">Adult Movies & Anime</h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/60">
          R, NC-17, TV-MA, and explicitly 18+ titles are hidden from the regular catalog. Unlock this
          section with an adult profile, age confirmation, and your AintFlix password.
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
          <h1 className="mt-1 font-display text-3xl font-black text-white sm:text-4xl">Adult Movies & Anime</h1>
          <p className="mt-2 text-xs leading-relaxed text-white/50">
            Mature titles from the loaded metadata pages. Playback availability depends on the selected provider.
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
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="group overflow-hidden rounded-xl border border-white/10 bg-[#1b1b1b] text-left transition hover:border-red-400/50 hover:ring-1 hover:ring-red-400/40"
            >
              <div className="relative aspect-[2/3] w-full">
                <PosterArt item={item} variant="poster" className="h-full w-full" />
                <span className="absolute left-2 top-2 rounded bg-black/80 px-2 py-1 text-[10px] font-black text-red-200">
                  {adultRatingLabel(item)}
                </span>
              </div>
              <div className="p-3">
                <h2 className="line-clamp-1 text-sm font-bold text-white">{item.title}</h2>
                <p className="mt-1 line-clamp-1 text-[11px] text-white/50">
                  {item.type === 'anime' ? 'Anime' : item.type === 'series' ? 'TV series' : 'Movie'} · {item.year || 'TBA'}
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-white/75">
                  <Play className="h-3.5 w-3.5" /> Details & sources
                </span>
              </div>
            </button>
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
              : 'TMDB list responses often omit certifications. Open a title to load its real rating, or load more pages to discover additional R/TV-MA movies and anime.'}
          </p>
          {(hasMore || error) && onLoadMore && (
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loading}
              className="mt-5 rounded-xl border border-white/20 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 disabled:opacity-50"
            >
              {loading ? 'Loading…' : error ? 'Retry Adult Metadata' : 'Load More Metadata'}
            </button>
          )}
        </div>
      )}

      {items.length > 0 && (hasMore || error) && onLoadMore && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading}
            className="rounded-xl border border-white/20 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 disabled:opacity-50"
          >
            {loading ? 'Loading metadata…' : error ? 'Retry Adult Metadata' : 'Load More Adult Metadata'}
          </button>
        </div>
      )}
    </main>
  );
};
