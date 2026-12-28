import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Plus, Check, Sparkles, Star, Users } from 'lucide-react';
import type { MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { getSimilarItems } from '../utils/recommendations';
import {
  fetchTmdbDetails,
  fetchTmdbSeason,
  type TmdbDetails,
  type TmdbEpisode,
} from '../utils/tmdb';
import {
  buildPlayerUrl,
  canPlayItem,
  canPlayWithProvider,
  getProviderMediaType,
  type PlayerProvider,
} from '../utils/player';

interface DetailModalProps {
  item: MediaItem | null;
  catalog: MediaItem[];
  inWatchlist: boolean;
  dolbyAtmosEnabled: boolean;
  autoPlay?: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
  onWatch: (item: MediaItem, episodeNumber?: number, seasonNumber?: number) => void;
  onToggleWatchlist: (id: string) => void;
}

interface DisplayEpisode {
  number: number;
  title: string;
  synopsis: string;
  duration?: string;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  item,
  catalog,
  inWatchlist,
  onClose,
  onSelect,
  onWatch,
  onToggleWatchlist,
  autoPlay = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedEp, setSelectedEp] = useState(1);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [audioMode, setAudioMode] = useState<'SUB' | 'DUB'>('SUB');
  const [provider, setProvider] = useState<PlayerProvider>('bingeapi');
  const [details, setDetails] = useState<TmdbDetails | null>(null);
  const [seasonEpisodes, setSeasonEpisodes] = useState<TmdbEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setSelectedEp(1);
    setSelectedSeason(1);
    setProvider('bingeapi');
    setDetails(null);
    setSeasonEpisodes([]);
    if (!item) return;

    if (autoPlay && canPlayItem(item)) setIsPlaying(true);

    let active = true;
    fetchTmdbDetails(item).then((nextDetails) => {
      if (active && nextDetails) setDetails(nextDetails);
    });
    return () => {
      active = false;
    };
  }, [item, autoPlay]);

  // TMDB TV details contain season summaries; the season endpoint contains
  // the actual episode names and numbers used by the embed URL.
  useEffect(() => {
    if (
      !item ||
      getProviderMediaType(item) !== 'tv' ||
      !canPlayItem(item) ||
      (item.episodes && item.episodes.length > 0)
    ) {
      setSeasonEpisodes([]);
      setEpisodesLoading(false);
      return;
    }

    let active = true;
    setEpisodesLoading(true);
    fetchTmdbSeason(item, selectedSeason).then((episodes) => {
      if (!active) return;
      setSeasonEpisodes(episodes ?? []);
      setEpisodesLoading(false);
    });
    return () => {
      active = false;
    };
  }, [item, selectedSeason]);

  if (!item) return null;

  const similar = getSimilarItems(item, catalog, 4);
  const displayScore = details?.voteAverage ?? item.score;
  const displayOverview = details?.overview ?? item.description;
  const displayDuration = details?.runtime ?? item.duration;
  const displayGenres = details?.genres?.length ? details.genres : item.genres;
  const availableProviders = (['bingeapi', 'vidlink'] as const).filter((source) =>
    canPlayWithProvider(item, source)
  );
  const activeProvider = availableProviders.includes(provider)
    ? provider
    : availableProviders[0];
  const playable = availableProviders.length > 0;
  const playerUrl =
    isPlaying && activeProvider
      ? buildPlayerUrl(item, {
          season: selectedSeason,
          episode: selectedEp,
          provider: activeProvider,
          audioMode,
        })
      : null;
  const displayEpisodes: DisplayEpisode[] =
    item.episodes && item.episodes.length > 0 ? item.episodes : seasonEpisodes;
  const isTv = getProviderMediaType(item) === 'tv';

  const handlePlay = () => {
    if (activeProvider && activeProvider !== provider) setProvider(activeProvider);
    setIsPlaying(true);
    if (playable && !isTv) {
      onWatch(item, undefined, undefined);
    } else if (playable) {
      onWatch(item, selectedEp, selectedSeason);
    }
  };

  const handleEpisodeSelect = (episodeNumber: number) => {
    if (activeProvider && activeProvider !== provider) setProvider(activeProvider);
    setSelectedEp(episodeNumber);
    setIsPlaying(true);
    if (playable) onWatch(item, episodeNumber, selectedSeason);
  };

  const closePlayer = () => setIsPlaying(false);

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

          {/* Full movie/episode player. Trailers are never used as a substitute. */}
          <div className="relative h-64 w-full overflow-hidden bg-black sm:h-[400px]">
            {isPlaying ? (
              playerUrl ? (
                <iframe
                  key={playerUrl}
                  src={playerUrl}
                  title={`${item.title} ${isTv ? `season ${selectedSeason} episode ${selectedEp}` : 'movie'} player`}
                  className="absolute inset-0 h-full w-full"
                  frameBorder="0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                />
              ) : (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/85 p-6 text-center backdrop-blur-sm">
                  <p className="font-display text-xl font-bold text-white sm:text-2xl">
                    Full playback is not available for this title
                  </p>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-white/65">
                    No playable source is available for this title with the selected provider. Local
                    demo entries need a provider ID; real TMDB titles can use BingeAPI or VidLink.
                  </p>
                  <button
                    onClick={closePlayer}
                    className="mt-5 inline-flex items-center gap-2 rounded bg-white px-4 py-2 text-xs font-bold text-black"
                  >
                    Back to details
                  </button>
                </div>
              )
            ) : (
              <>
                <PosterArt item={item} variant="backdrop" className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/25 to-transparent" />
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
                  <h2 className="font-display text-3xl font-black text-white drop-shadow sm:text-5xl">
                    {item.title}
                  </h2>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      onClick={handlePlay}
                      className="inline-flex items-center gap-2 rounded bg-white px-6 py-2.5 text-sm font-bold text-black transition hover:bg-white/85"
                    >
                      <Play className="h-4 w-4 fill-black" />
                      {playable ? 'Watch Now' : 'Play'}
                    </button>
                    {availableProviders.length > 1 && (
                      <div
                        className="flex items-center gap-1 rounded border border-white/15 bg-black/40 p-1"
                        aria-label="Playback source"
                      >
                        <span className="px-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                          Source
                        </span>
                        {availableProviders.map((source) => (
                          <button
                            key={source}
                            onClick={() => setProvider(source)}
                            className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                              activeProvider === source
                                ? 'bg-[#ec4899] text-black'
                                : 'text-white/65 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {source === 'bingeapi' ? 'BingeAPI' : 'VidLink'}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => onToggleWatchlist(item.id)}
                      className="inline-flex items-center gap-2 rounded border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      {inWatchlist ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                      {inWatchlist ? 'In My List' : 'My List'}
                    </button>
                    {item.type === 'anime' && item.subDub && item.subDub.length > 1 && (
                      <div
                        className="flex rounded border border-white/15 bg-black/50 p-0.5"
                        title="Audio and subtitle tracks can also be changed inside the player"
                      >
                        {item.subDub.map((mode) => (
                          <button
                            key={mode}
                            onClick={() => setAudioMode(mode)}
                            className={`rounded px-3 py-1.5 text-xs font-bold transition ${
                              audioMode === mode ? 'bg-[#f47521] text-black' : 'text-white/65'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Details body */}
          <div className="space-y-6 p-6 sm:p-8">
            {isPlaying && (
              <button
                onClick={closePlayer}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
              >
                Back to details
              </button>
            )}
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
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

            {/* Local episodes or real TMDB season episodes */}
            {isTv && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-white">Episodes</h3>
                  {details?.seasons && details.seasons.length > 0 && (
                    <label className="flex items-center gap-2 text-xs text-white/60">
                      Season
                      <select
                        aria-label="Select season"
                        value={selectedSeason}
                        onChange={(event) => {
                          setSelectedSeason(Number(event.target.value));
                          setSelectedEp(1);
                          setSeasonEpisodes([]);
                        }}
                        className="rounded border border-white/15 bg-[#1f1f1f] px-2 py-1.5 text-xs text-white focus:outline-none"
                      >
                        {details.seasons.map((season) => (
                          <option key={season.seasonNumber} value={season.seasonNumber}>
                            {season.name} ({season.episodeCount} episodes)
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {displayEpisodes.length > 0 ? (
                  <div className="space-y-2">
                    {displayEpisodes.map((ep) => (
                      <button
                        key={ep.number}
                        onClick={() => handleEpisodeSelect(ep.number)}
                        className="flex w-full items-center justify-between gap-4 rounded-lg border border-white/5 bg-white/[0.03] p-3.5 text-left transition hover:bg-white/[0.08]"
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {ep.number}. {ep.title}
                          </p>
                          <p className="mt-0.5 text-xs text-white/55">{ep.synopsis}</p>
                        </div>
                        <span className="shrink-0 text-xs text-white/50">{ep.duration || 'Episode'}</span>
                      </button>
                    ))}
                  </div>
                ) : episodesLoading ? (
                  <p className="text-xs text-white/50">Loading episodes…</p>
                ) : (
                  <p className="text-xs leading-relaxed text-white/50">
                    Episode selection is also available inside the player.
                  </p>
                )}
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
                      setSelectedSeason(1);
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
