import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Plus, Check, Volume2, Sparkles, Pause } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { getSimilarItems } from '../utils/recommendations';
import { dolbyAtmosEngine } from '../utils/dolbyAtmos';

interface DetailModalProps {
  item: MediaItem | null;
  catalog: MediaItem[];
  inWatchlist: boolean;
  dolbyAtmosEnabled: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
  onWatch: (item: MediaItem, episodeNumber?: number) => void;
  onToggleWatchlist: (id: string) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  item,
  catalog,
  inWatchlist,
  dolbyAtmosEnabled,
  onClose,
  onSelect,
  onWatch,
  onToggleWatchlist,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedEp, setSelectedEp] = useState<number>(1);
  const [audioMode, setAudioMode] = useState<'SUB' | 'DUB'>('SUB');

  if (!item) return null;

  const similar = getSimilarItems(item, catalog, 4);

  const handlePlay = () => {
    setIsPlaying(true);
    dolbyAtmosEngine.playTestChord(dolbyAtmosEnabled);
    onWatch(item, item.episodes ? selectedEp : undefined);
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          setIsPlaying(false);
          onClose();
        }}
      >
        <motion.div
          className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0e0f17] shadow-2xl"
          initial={{ scale: 0.92, y: 24, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.95, y: 16, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={() => {
              setIsPlaying(false);
              onClose();
            }}
            className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white/80 backdrop-blur transition hover:bg-black hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Hero / Interactive Player */}
          <div className="relative h-64 sm:h-80 w-full overflow-hidden">
            <PosterArt item={item} variant="backdrop" className="h-full w-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0e0f17] via-[#0e0f17]/30 to-transparent" />

            {isPlaying ? (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
                <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white">
                  <Volume2 className={`h-3.5 w-3.5 ${dolbyAtmosEnabled ? 'text-cyan-300' : 'text-white/50'}`} />
                  {dolbyAtmosEnabled ? 'Dolby Atmos Spatial Audio Active' : 'Standard Stereo Audio'}
                </div>
                <p className="mt-4 font-display text-2xl font-bold text-white">
                  Now Playing: {item.title}
                  {item.episodes ? ` — Ep ${selectedEp}` : ''}
                </p>
                <p className="mt-1 text-xs text-white/60">
                  Saved to your Watch History · Demo preview stream
                </p>
                <div className="mt-5 h-1.5 w-64 overflow-hidden rounded-full bg-white/15">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: 'var(--accent)' }}
                    initial={{ width: '12%' }}
                    animate={{ width: '78%' }}
                    transition={{ duration: 8, ease: 'linear' }}
                  />
                </div>
                <button
                  onClick={() => setIsPlaying(false)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause Preview
                </button>
              </div>
            ) : (
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="text-emerald-400">★ {item.score}/10</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-white/90">{item.rating}</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-white/90">{item.resolution}</span>
                  <span className="text-white/70">{item.year} · {item.duration}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">{item.title}</h2>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handlePlay}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-white/90"
                  >
                    <Play className="h-4 w-4 fill-black" /> Play {item.episodes ? `Ep ${selectedEp}` : 'Now'}
                  </button>
                  <button
                    onClick={() => onToggleWatchlist(item.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                  >
                    {inWatchlist ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                    {inWatchlist ? 'In Watchlist' : 'Watchlist'}
                  </button>
                  {item.type === 'anime' && item.subDub && item.subDub.length > 1 && (
                    <div className="flex rounded-xl border border-white/15 bg-black/40 p-0.5">
                      {item.subDub.map((m) => (
                        <button
                          key={m}
                          onClick={() => setAudioMode(m)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            audioMode === m ? 'bg-orange-500 text-black' : 'text-white/60'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Details body */}
          <div className="space-y-6 p-6 sm:p-8">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="md:col-span-2 space-y-2">
                <p className="text-sm font-semibold text-white/90">{item.tagline}</p>
                <p className="text-sm leading-relaxed text-white/70">{item.description}</p>
              </div>
              <div className="space-y-2 text-xs text-white/65">
                <p><span className="text-white/40">Genres:</span> {item.genres.join(', ')}</p>
                <p><span className="text-white/40">Cast:</span> {item.cast.join(', ')}</p>
                <p>
                  <span className="text-white/40">Audio:</span>{' '}
                  {item.dolbyAtmos ? 'Dolby Atmos Spatial 3D' : 'Stereo 2.0'}
                </p>
              </div>
            </div>

            {/* Episodes for series / anime */}
            {item.episodes && item.episodes.length > 0 && (
              <div>
                <h3 className="mb-3 font-display text-base font-bold text-white">Episodes</h3>
                <div className="space-y-2">
                  {item.episodes.map((ep) => {
                    const active = selectedEp === ep.number;
                    return (
                      <button
                        key={ep.number}
                        onClick={() => {
                          setSelectedEp(ep.number);
                          setIsPlaying(true);
                          dolbyAtmosEngine.playTestChord(dolbyAtmosEnabled);
                          onWatch(item, ep.number);
                        }}
                        className={`flex w-full items-center justify-between gap-4 rounded-xl border p-3.5 text-left transition ${
                          active
                            ? 'border-white/30 bg-white/10'
                            : 'border-white/5 bg-white/[0.03] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {ep.number}. {ep.title}
                          </p>
                          <p className="mt-0.5 text-xs text-white/55">{ep.synopsis}</p>
                        </div>
                        <span className="shrink-0 text-xs text-white/50">{ep.duration}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* More Like This */}
            <div>
              <div className="mb-3 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <h3 className="font-display text-base font-bold text-white">More Like This</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {similar.map((sim) => (
                  <button
                    key={sim.id}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedEp(1);
                      onSelect(sim);
                    }}
                    className="group overflow-hidden rounded-xl border border-white/10 text-left transition hover:border-white/30"
                  >
                    <PosterArt item={sim} showTitle className="h-40 w-full" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
