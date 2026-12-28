import React from 'react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { ScrollableRow } from './ScrollableRow';

interface Top10RowProps {
  items: MediaItem[];
  onSelect: (item: MediaItem) => void;
}

export const Top10Row: React.FC<Top10RowProps> = ({ items, onSelect }) => {
  const ranked = items
    .filter((i) => typeof i.top10Rank === 'number')
    .sort((a, b) => (a.top10Rank ?? 99) - (b.top10Rank ?? 99))
    .slice(0, 10);

  if (ranked.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1600px] px-4 py-4 sm:px-10">
      <h2 className="mb-3 text-base sm:text-xl font-bold text-[#e5e5e5]">
        Top 10 Shows & Movies Today
      </h2>

      <ScrollableRow
        label="Top 10 Shows and Movies"
        itemCount={ranked.length}
        scrollerClassName="flex gap-4 pb-2 pt-1"
      >
        {ranked.map((item, idx) => (
          <button
            type="button"
            key={item.id}
            onClick={() => onSelect(item)}
            className="group relative flex shrink-0 items-end text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="top10-number z-10 -mr-6 select-none text-[115px] sm:text-[148px] font-black leading-[0.8] transition group-hover:scale-105">
              {idx + 1}
            </span>
            <div className="relative h-44 w-32 sm:h-52 sm:w-36 overflow-hidden rounded bg-[#181818] shadow-xl transition group-hover:scale-105">
              <PosterArt item={item} variant="poster" className="h-full w-full" />
            </div>
          </button>
        ))}
      </ScrollableRow>
    </section>
  );
};
