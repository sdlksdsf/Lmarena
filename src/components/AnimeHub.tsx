import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Calendar, Subtitles, Play } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';

interface AnimeHubProps {
  animeItems: MediaItem[];
  onSelect: (item: MediaItem) => void;
}

const DAYS = ['All', 'Mon', 'Wed', 'Fri', 'Sat', 'Sun'] as const;

export const AnimeHub: React.FC<AnimeHubProps> = ({ animeItems, onSelect }) => {
  const [selectedDay, setSelectedDay] = useState<(typeof DAYS)[number]>('All');
  const [audioFilter, setAudioFilter] = useState<'ALL' | 'SUB' | 'DUB'>('ALL');

  const filtered = animeItems.filter((item) => {
    const dayOk = selectedDay === 'All' || item.simulcastDay === selectedDay;
    const audioOk = audioFilter === 'ALL' || (item.subDub?.includes(audioFilter) ?? false);
    return dayOk && audioOk;
  });

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-24 sm:px-8">
      {/* Crunchyroll-inspired Anime Header */}
      <div className="relative overflow-hidden rounded-3xl border border-orange-500/20 bg-gradient-to-br from-[#1f1024] via-[#121225] to-[#0a0a12] p-6 sm:p-10">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-orange-500/20 blur-[90px]" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-300 border border-orange-500/30">
            <Sparkles className="h-3.5 w-3.5" /> AintFlix Anime Hub · Simulcasts
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold text-white">
            Seasonal Simulcasts & Dubs
          </h1>
          <p className="mt-2 text-sm text-white/70">
            Crunchyroll-inspired anime discovery with weekly release schedules, Sub/Dub filtering, and Dolby Atmos
            spatial audio.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="mr-1 h-4 w-4 text-white/50" />
          {DAYS.map((day) => (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedDay === day
                  ? 'bg-orange-500 text-black'
                  : 'border border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {day}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 p-1">
          <Subtitles className="ml-2 h-3.5 w-3.5 text-white/50" />
          {(['ALL', 'SUB', 'DUB'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setAudioFilter(f)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                audioFilter === f ? 'bg-white text-black' : 'text-white/60 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <motion.button
            key={item.id}
            onClick={() => onSelect(item)}
            whileHover={{ y: -4 }}
            className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0e0f17] text-left transition hover:border-orange-500/40"
          >
            <div className="relative h-48 w-full">
              <PosterArt item={item} variant="backdrop" className="h-full w-full" />
              <div className="absolute left-3 top-3 flex gap-1.5">
                {item.simulcastDay && (
                  <span className="rounded-md bg-orange-500 px-2 py-0.5 text-[10px] font-extrabold text-black">
                    New {item.simulcastDay}
                  </span>
                )}
                {item.subDub?.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <span className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-black opacity-0 shadow-lg transition group-hover:opacity-100">
                <Play className="h-4 w-4 fill-black" />
              </span>
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
                <span className="text-xs font-bold text-emerald-400">★ {item.score}</span>
              </div>
              <p className="mt-1 text-xs text-white/60 line-clamp-2">{item.description}</p>
              <p className="mt-2.5 text-[11px] font-medium text-orange-300/80">
                {item.seasonLabel ?? 'Featured Anime'} · {item.duration}
              </p>
            </div>
          </motion.button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-sm text-white/50">
          No anime match that schedule/audio filter for your current age profile.
        </div>
      )}
    </div>
  );
};
