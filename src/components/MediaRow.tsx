import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';

interface MediaRowProps {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  matchScores?: Record<string, number>;
  progressMap?: Record<string, number>;
  onSelect: (item: MediaItem) => void;
}

export const MediaRow: React.FC<MediaRowProps> = ({
  title,
  items,
  matchScores,
  progressMap,
  onSelect,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scroll = (dir: -1 | 1) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: dir * scrollerRef.current.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section className="group/row relative mx-auto max-w-[1600px] px-4 py-3.5 sm:px-10">
      <h2 className="mb-2.5 text-base sm:text-xl font-bold text-[#e5e5e5] transition hover:text-white">
        {title}
      </h2>

      <div className="relative">
        <button
          onClick={() => scroll(-1)}
          aria-label="Scroll left"
          className="absolute left-0 top-0 z-20 hidden h-full w-10 items-center justify-center bg-black/55 text-white opacity-0 transition group-hover/row:opacity-100 sm:flex hover:bg-black/75"
        >
          <ChevronLeft className="h-7 w-7" />
        </button>

        <div
          ref={scrollerRef}
          className="no-scrollbar flex gap-2 overflow-x-auto scroll-smooth py-1"
        >
          {items.map((item) => {
            const progress = progressMap?.[item.id];
            const match = matchScores?.[item.id];
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item)}
                className="group relative aspect-video w-[64vw] sm:w-[240px] lg:w-[270px] shrink-0 overflow-hidden rounded bg-[#181818] text-left transition-transform duration-300 hover:z-10 hover:scale-105"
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
        </div>

        <button
          onClick={() => scroll(1)}
          aria-label="Scroll right"
          className="absolute right-0 top-0 z-20 hidden h-full w-10 items-center justify-center bg-black/55 text-white opacity-0 transition group-hover/row:opacity-100 sm:flex hover:bg-black/75"
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      </div>
    </section>
  );
};
