import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Plus, Check, Sparkles, Pause, Star, Users } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { getSimilarItems } from '../utils/recommendations';
import { fetchTmdbDetails, type TmdbDetails } from '../utils/tmdb';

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
  onClose,
  onSelect,
  onWatch,
  onToggleWatchlist,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedEp, setSelectedEp] = useState<number>(1);
  const [audioMode, setAudioMode] = useState<'SUB' | 'DUB'>('SUB');
  const [details, setDetails] = useState<TmdbDetails | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setDetails(null);
    if (!item) return;
    let active = true;
    fetchTmdbDetails(item).then((d) => {
      if (active && d) setDetails(d);
    });
    return () => {
      active = false;
    };
  }, [item]);

  if (!item) return null;

  const similar = getSimilarItems(item, catalog, 4);
  const displayScore = details?.voteAverage ?? item.score;
  const displayOverview = details?.overview ?? item.description;
  const displayDuration = details?.runtime ?? item.duration;
  const displayGenres = details?.genres?.length ? details.genres : item.genres;

  const handlePlay = () => {
    setIsPlaying(true);
    onWatch(item, item.episodes ? selectedEp : undefined);
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          setIsPlaying(false);
          onClose();
        }}
      >
        <motion.div
          className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/10 bg-[#141414] shadow-2xl"
          initial={{ scale: 0.94, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.96, y: 12, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              setIsPlaying(false);
              onClose();
            }}
            className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-black"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Hero / Official Trailer Player */}
          <div className="relative h-64 sm:h-[400px] w-full overflow-hidden bg-black">
            {isPlaying && details?.trailerKey ? (
              <iframe
                src={`https://www.youtube.com/embed/${details.trailerKey}?autoplay=1&rel=0&modestbranding=1`}
                title={`${item.title} Official Trailer`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <>
                <PosterArt item={item} variant="backdrop" className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/25 to-transparent" />

                {isPlaying ? (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 p-6 text-center backdrop-blur-sm">
                    <p className="font-display text-xl sm:text-2xl font-bold text-white">
                      {item.title}
                    </p>
                    <p className="mt-2 max-w-md text-xs text-white/65">
                      No official YouTube trailer is listed on TMDB for this title yet. Saved to your Watch History.
                    </p>
                    <button
                      onClick={() => setIsPlaying(false)}
                      className="mt-5 inline-flex items-center gap-2 rounded bg-white px-4 py-2 text-xs font-bold text-black"
                    >
                      <Pause className="h-3.5 w-3.5" /> Close Player
                    </button>
                  </div>
                ) : (
                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Star className="h-3.5 w-3.5 fill-emerald-400" />
                        {displayScore}/10
                        {details?.voteCount ? ` (${details.voteCount.toLocaleString()} votes)` : ''}
                      </span>
                      <span className="rounded border border-white/25 px-1.5 py-0.5 text-[11px] text-white/90">
                        {item.rating}
                      </span>
                      <span className="text-white/75">{item.year} · {displayDuration}</span>
                    </div>
                    <h2 className="font-display text-3xl sm:text-5xl font-black text-white drop-shadow">
                      {item.title}
                    </h2>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button
                        onClick={handlePlay}
                        className="inline-flex items-center gap-2 rounded bg-white px-6 py-2.5 text-sm font-bold text-black transition hover:bg-white/85"
                      >
                        <Play className="h-4 w-4 fill-black" />
                        {details?.trailerKey ? 'Play Official Trailer' : 'Play Preview'}
                      </button>
                      <button
                        onClick={() => onToggleWatchlist(item.id)}
                        className="inline-flex items-center gap-2 rounded border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                      >
                        {inWatchlist ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                        {inWatchlist ? 'In My List' : 'My List'}
                      </button>
                      {item.type === 'anime' && item.subDub && item.subDub.length > 1 && (
                        <div className="flex rounded border border-white/15 bg-black/50 p-0.5">
                          {item.subDub.map((m) => (
                            <button
                              key={m}
                              onClick={() => setAudioMode(m)}
                              className={`rounded px-3 py-1.5 text-xs font-bold transition ${
                                audioMode === m ? 'bg-[#f47521] text-black' : 'text-white/65'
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
              </>
            )}
          </div>

          {/* Details body */}
          <div className="space-y-6 p-6 sm:p-8">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="md:col-span-2 space-y-2">
                <p className="text-sm leading-relaxed text-white/85">{displayOverview}</p>
              </div>
              <div className="space-y-2 text-xs text-white/70">
                <p><span className="text-white/45">Genres:</span> {displayGenres.join(', ')}</p>
                <p><span className="text-white/45">Release Year:</span> {item.year}</p>
                <p><span className="text-white/45">Rating:</span> {item.rating}</p>
                <p><span className="text-white/45">Runtime:</span> {displayDuration}</p>
              </div>
            </div>

            {/* Real Cast & Characters */}
            {details?.cast && details.cast.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4 text-white/65" />
                  <h3 className="font-display text-base font-bold text-white">Cast & Characters</h3>
                </div>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                  {details.cast.map((actor) => (
                    <div
                      key={actor.id}
                      className="w-28 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#1f1f1f]"
                    >
                      {actor.profileUrl ? (
                        <img
                          src={actor.profileUrl}
                          alt={actor.name}
                          loading="lazy"
                          className="h-32 w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-32 w-full items-center justify-center bg-white/5 text-lg font-bold text-white/30">
                          {actor.name.slice(0, 1)}
                        </div>
                      )}
                      <div className="p-2">
                        <p className="text-[11px] font-bold text-white line-clamp-1">{actor.name}</p>
                        <p className="text-[10px] text-white/55 line-clamp-1">{actor.character}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Episodes for local series / anime */}
            {item.episodes && item.episodes.length > 0 && (
              <div>
                <h3 className="mb-3 font-display text-base font-bold text-white">Episodes</h3>
                <div className="space-y-2">
                  {item.episodes.map((ep) => (
                    <button
                      key={ep.number}
                      onClick={() => {
                        setSelectedEp(ep.number);
                        setIsPlaying(true);
                        onWatch(item, ep.number);
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-lg border border-white/5 bg-white/[0.03] p-3.5 text-left transition hover:bg-white/[0.08]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {ep.number}. {ep.title}
                        </p>
                        <p className="mt-0.5 text-xs text-white/55">{ep.synopsis}</p>
                      </div>
                      <span className="shrink-0 text-xs text-white/50">{ep.duration}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* More Like This */}
            <div>
              <div className="mb-3 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#e50914]" />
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
                    className="group overflow-hidden rounded-lg border border-white/10 text-left transition hover:border-white/40"
                  >
                    <PosterArt item={sim} variant="backdrop" showTitle className="aspect-video w-full" />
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
