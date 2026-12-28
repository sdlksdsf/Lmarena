import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Calendar, Subtitles, Sparkles, Info } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { MediaRow } from './MediaRow';
import { PaginatedGrid } from './PaginatedGrid';

interface AnimeHubProps {
  animeItems: MediaItem[];
  onSelect: (item: MediaItem) => void;
}

const DAYS = ['All', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const ANIME_GENRES = ['All', 'Action', 'Fantasy', 'Sci-Fi', 'Adventure', 'Mystery', 'Comedy', 'Drama', 'Romance'];

function itemDay(item: MediaItem): (typeof DAYS)[number] | null {
  if (item.nextAiringAt) {
    return new Date(item.nextAiringAt * 1000).toLocaleDateString('en-US', {
      weekday: 'short',
    }) as (typeof DAYS)[number];
  }
  // Only the offline demo catalog has hand-authored schedule labels.
  return !item.metadataSource || item.metadataSource === 'local' ? item.simulcastDay ?? null : null;
}

function nextAiringLabel(item: MediaItem): string {
  if (item.nextAiringAt) {
    return new Date(item.nextAiringAt * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  }
  return itemDay(item) ? `${itemDay(item)} · demo` : '';
}

export const AnimeHub: React.FC<AnimeHubProps> = ({ animeItems, onSelect }) => {
  const [selectedDay, setSelectedDay] = useState<(typeof DAYS)[number]>('All');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [audioFilter, setAudioFilter] = useState<'ALL' | 'SUB' | 'DUB'>('ALL');

  const spotlight = useMemo(
    () => animeItems.slice().sort((a, b) => b.score - a.score)[0] ?? animeItems[0],
    [animeItems]
  );

  const filtered = useMemo(
    () =>
      animeItems.filter((item) => {
        const dayOk = selectedDay === 'All' || itemDay(item) === selectedDay;
        const genreOk = selectedGenre === 'All' || item.genres.includes(selectedGenre);
        // Unknown track availability must not hide every AniList title when a
        // viewer chooses a preference. Known track lists still filter normally.
        const audioOk =
          audioFilter === 'ALL' || !item.subDub || item.subDub.includes(audioFilter);
        return dayOk && genreOk && audioOk;
      }),
    [animeItems, selectedDay, selectedGenre, audioFilter]
  );

  const topRated = useMemo(
    () => animeItems.slice().sort((a, b) => b.score - a.score).slice(0, 12),
    [animeItems]
  );
  const actionAnime = useMemo(
    () => animeItems.filter((i) => i.genres.includes('Action') || i.genres.includes('Adventure')),
    [animeItems]
  );
  const fantasyAnime = useMemo(
    () => animeItems.filter((i) => i.genres.includes('Fantasy') || i.genres.includes('Sci-Fi')),
    [animeItems]
  );

  return (
    <div className="min-h-screen bg-[#141414] pb-20">
      {/* Crunchyroll-style Full-Bleed Anime Spotlight Hero */}
      {spotlight && (
        <section className="relative h-[68vh] sm:h-[78vh] w-full overflow-hidden">
          <div className="absolute inset-0">
            <PosterArt item={spotlight} variant="backdrop" className="h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/65 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-black/40" />
          </div>
          <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-end px-4 pb-16 sm:px-10">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#f47521] px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-black">
                <Sparkles className="h-3 w-3" /> Anime Hub · AniList + TMDB
              </span>
              <h1 className="mt-3 font-display text-4xl sm:text-6xl font-black text-white drop-shadow-lg">
                {spotlight.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/80">
                <span className="text-emerald-400">{spotlight.score > 0 ? `★ ${spotlight.score}` : 'Not rated'}</span>
                <span>·</span>
                <span>{spotlight.year || 'TBA'}</span>
                <span>·</span>
                <span>{spotlight.genres.join(' · ')}</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-white/85 line-clamp-3">
                {spotlight.description}
              </p>
              <div className="mt-6 flex items-center gap-3">
                <button
                  onClick={() => onSelect(spotlight)}
                  className="inline-flex items-center gap-2 rounded bg-[#f47521] px-6 py-2.5 text-sm font-bold text-black transition hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-black" /> View Sources
                </button>
                <button
                  onClick={() => onSelect(spotlight)}
                  className="inline-flex items-center gap-2 rounded bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/25"
                >
                  <Info className="h-4 w-4" /> Details
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Curated Horizontal Rows */}
      <div className="-mt-6 relative z-20 space-y-2">
        <MediaRow title="Most Popular Anime" items={topRated} onSelect={onSelect} />
        <MediaRow title="Action & Shonen Picks" items={actionAnime} onSelect={onSelect} />
        <MediaRow title="Fantasy & Sci-Fi Worlds" items={fantasyAnime} onSelect={onSelect} />
      </div>

          {/* Interactive Next-Airing & Genre Explorer */}
      <section className="mx-auto mt-8 max-w-[1600px] px-4 sm:px-10">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Browse All Anime ({filtered.length})</h2>
            <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/40 p-1">
                  <Subtitles className="ml-2 h-3.5 w-3.5 text-white/50" />
                  <span className="mr-1 text-[10px] text-white/40">Audio preference</span>
                  {(['ALL', 'SUB', 'DUB'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setAudioFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    audioFilter === f ? 'bg-[#f47521] text-black' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Genre Pills */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {ANIME_GENRES.map((g) => (
              <button
                key={g}
                onClick={() => setSelectedGenre(g)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedGenre === g
                    ? 'bg-white text-black'
                    : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Next episode day, when supplied by AniList */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
            <Calendar className="mr-1 h-4 w-4 shrink-0 text-[#f47521]" />
            {DAYS.map((day) => (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`shrink-0 rounded px-3 py-1 text-xs font-semibold transition ${
                  selectedDay === day
                    ? 'bg-[#f47521] text-black'
                    : 'bg-white/5 text-white/70 hover:bg-white/15'
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>

        {/* Full Responsive Anime Grid */}
        <PaginatedGrid
          items={filtered}
          pageSize={60}
          className="mt-6"
          renderItem={(item) => (
            <motion.button
              onClick={() => onSelect(item)}
              whileHover={{ y: -4 }}
              className="group overflow-hidden rounded bg-[#1b1b1b] text-left transition hover:ring-2 hover:ring-[#f47521] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f47521]"
            >
              <div className="relative aspect-[2/3] w-full">
                <PosterArt item={item} variant="poster" className="h-full w-full" />
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  {item.subDub?.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-white"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-2.5">
                <h3 className="text-xs sm:text-sm font-bold text-white line-clamp-1">{item.title}</h3>
                <div className="mt-1 flex items-center justify-between text-[10px] text-white/60">
                  <span>{nextAiringLabel(item) ? `${nextAiringLabel(item)} · ` : ''}{item.year || 'TBA'}</span>
                  <span className="font-semibold text-emerald-400">{item.score > 0 ? `★ ${item.score}` : 'Not rated'}</span>
                </div>
              </div>
            </motion.button>
          )}
        />

        {filtered.length === 0 && (
          <div className="mt-8 rounded-lg border border-white/10 bg-white/[0.03] p-10 text-center text-sm text-white/55">
            No anime found for that genre/day/audio combination. Try resetting a filter.
          </div>
        )}
      </section>
    </div>
  );
};
