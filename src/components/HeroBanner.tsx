import React from 'react';
import { motion } from 'framer-motion';
import { Play, Info, Plus, Check } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { ratingDisplayLabel } from '../utils/ratings';

interface HeroBannerProps {
  item: MediaItem;
  inWatchlist: boolean;
  dolbyAtmosEnabled: boolean;
  onPlay: (item: MediaItem) => void;
  onInfo: (item: MediaItem) => void;
  onToggleWatchlist: (id: string) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  item,
  inWatchlist,
  onPlay,
  onInfo,
  onToggleWatchlist,
}) => {
  return (
    <section className="relative h-[78vh] sm:h-[88vh] w-full overflow-hidden">
      <div className="absolute inset-0">
        <PosterArt item={item} variant="backdrop" className="h-full w-full" />
        {/* Authentic Netflix left + bottom vignette */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#141414]/95 via-[#141414]/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-black/30" />
      </div>

      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-end px-4 pb-24 sm:px-10 sm:pb-32">
        <motion.div
          key={item.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-xl"
        >
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-white/90">
            <span className="text-[#e50914] font-black text-base">A</span>
            <span>{item.type === 'anime' ? 'Anime Series' : item.type === 'series' ? 'Series' : 'Film'}</span>
            {item.top10Rank && (
              <span className="ml-2 rounded bg-[#e50914] px-1.5 py-0.5 text-[10px] tracking-wider text-white">
                TOP 10 #{item.top10Rank}
              </span>
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-black leading-[1.05] tracking-tight text-white drop-shadow-xl">
            {item.title}
          </h1>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-white/90 drop-shadow line-clamp-3">
            {item.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onPlay(item)}
              className="inline-flex items-center gap-2.5 rounded bg-white px-6 sm:px-7 py-2.5 text-sm sm:text-base font-bold text-black transition hover:bg-white/80"
            >
              <Play className="h-5 w-5 fill-black" />
              Play
            </button>
            <button
              onClick={() => onInfo(item)}
              className="inline-flex items-center gap-2.5 rounded bg-[#6d6d6e]/70 px-5 sm:px-6 py-2.5 text-sm sm:text-base font-bold text-white backdrop-blur-sm transition hover:bg-[#6d6d6e]/50"
            >
              <Info className="h-5 w-5" />
              More Info
            </button>
            <button
              onClick={() => onToggleWatchlist(item.id)}
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 border-white/60 bg-black/30 text-white transition hover:border-white"
              title={inWatchlist ? 'Remove from My List' : 'Add to My List'}
            >
              {inWatchlist ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Netflix right-side maturity badge */}
      <div className="hidden sm:flex items-center absolute bottom-32 right-0 z-10 border-l-[3px] border-white/80 bg-[#333333]/70 py-1.5 pl-3 pr-8 text-xs font-semibold text-white backdrop-blur-sm">
        {ratingDisplayLabel(item)}
      </div>
    </section>
  );
};
