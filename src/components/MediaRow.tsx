import React from 'react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { ScrollableRow } from './ScrollableRow';

interface MediaRowProps {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  matchScores?: Record<string, number>;
  progressMap?: Record<string, number>;
  onSelect: (item: MediaItem) => void;
  maxItems?: number;
}

export const MediaRow: React.FC<MediaRowProps> = ({
  title,
  subtitle,
  items,
  matchScores,
  progressMap,
  onSelect,
  maxItems = 60,
}) => {
  if (items.length === 0) return null;
  const visibleItems = items.slice(0, maxItems);

  return (
    <section className="group/row relative mx-auto max-w-[1600px] px-4 py-3.5 sm:px-10">
      <h2 className="mb-2.5 text-base sm:text-xl font-bold text-[#e5e5e5] transition hover:text-white">
        {title}
      </h2>
      {subtitle && <p className="mb-2 text-xs text-white/40">{subtitle}</p>}

      <ScrollableRow
        label={title}
        itemCount={visibleItems.length}
        scrollerClassName="flex gap-2 py-1"
      >
        {visibleItems.map((item) => {
          const progress = progressMap?.[item.id];
          const match = matchScores?.[item.id];
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => onSelect(item)}
              className="group relative aspect-video w-[64vw] sm:w-[240px] lg:w-[270px] shrink-0 overflow-hidden rounded bg-[#181818] text-left transition-transform duration-300 hover:z-10 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <PosterArt item={item} variant="backdrop" showTitle className="h-full w-full" />
              {match !== undefined && (
                <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                  {match}% Match
                </span>
              )}
              {progress !== undefined && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                  <div className="h-full bg-[#e50914]" style={{ width: `${Math.min(100, progress)}%` }} />
                </div>
              )}
            </button>
          );
        })}
      </ScrollableRow>
      {items.length > visibleItems.length && (
        <p className="mt-1 text-[10px] text-white/30">
          Showing the first {visibleItems.length} loaded titles. Open Movies, TV Shows, or Anime for the full grid.
        </p>
      )}
    </section>
  );
};
