import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Play, Plus, Check, Sparkles, Star, Users, ShieldAlert, Calendar } from 'lucide-react';
import type { Episode, MediaItem } from '../types';
import { PosterArt } from './PosterArt';
import { getSimilarItems } from '../utils/recommendations';
import { isMatureItem } from '../utils/catalog';
import {
  applyTmdbDetails,
  fetchTmdbDetails,
  fetchTmdbSeason,
  type TmdbDetails,
  type TmdbEpisode,
} from '../utils/tmdb';
import { findAniListMapping } from '../utils/anilist';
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
  adultUnlocked: boolean;
  adultProfile: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
  onWatch: (item: MediaItem, episodeNumber?: number, seasonNumber?: number) => void;
  onToggleWatchlist: (id: string) => void;
  onItemUpdated: (item: MediaItem) => void;
  onRequestAdultAccess: () => void;
}

const PROVIDER_LABELS: Record<PlayerProvider, string> = {
  bingeapi: 'BingeAPI',
  vidlink: 'VidLink',
  vidhawk: 'VidHawk (experimental)',
};

export const DetailModal: React.FC<DetailModalProps> = ({
  item,
  catalog,
  inWatchlist,
  onClose,
  onSelect,
  onWatch,
  onToggleWatchlist,
  onItemUpdated,
  onRequestAdultAccess,
  autoPlay = false,
  adultUnlocked,
  adultProfile,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedEp, setSelectedEp] = useState(1);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [audioMode, setAudioMode] = useState<'SUB' | 'DUB'>('SUB');
  const [provider, setProvider] = useState<PlayerProvider>('bingeapi');
  const [details, setDetails] = useState<TmdbDetails | null>(null);
  const [detailsItemId, setDetailsItemId] = useState<string | null>(null);
  const [detailsCheckedItemId, setDetailsCheckedItemId] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [seasonEpisodes, setSeasonEpisodes] = useState<TmdbEpisode[]>([]);
  const [episodesContext, setEpisodesContext] = useState<string | null>(null);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setSelectedEp(1);
    setSelectedSeason(1);
    setProvider('bingeapi');
    setDetails(null);
    setDetailsItemId(null);
    setDetailsCheckedItemId(null);
    setDetailsLoading(Boolean(item));
    setSeasonEpisodes([]);
    setEpisodesContext(null);
    if (!item) {
      setDetailsLoading(false);
      return;
    }

    const needsRatingCheck = Boolean(
      (item.tmdbId || item.metadataSource === 'tmdb' || item.metadataSource === 'anilist') &&
        !item.ratingVerified &&
        !item.isAdult
    );
    if (autoPlay && canPlayItem(item) && (!isMatureItem(item) || adultUnlocked) && !needsRatingCheck) {
      setIsPlaying(true);
    }

    let active = true;
    fetchTmdbDetails(item)
      .then((nextDetails) => {
        if (!active) return;
        setDetailsCheckedItemId(item.id);
        if (!nextDetails) return;
        setDetails(nextDetails);
        setDetailsItemId(item.id);
        const updated = applyTmdbDetails(item, nextDetails);
        if (nextDetails.seasons?.length && !nextDetails.seasons.some((season) => season.seasonNumber === 1)) {
          setSelectedSeason(nextDetails.seasons[0].seasonNumber);
        }
        onItemUpdated(updated);
      })
      .catch(() => {
        if (active) setDetailsCheckedItemId(item.id);
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });
    return () => {
      active = false;
    };
    // The id is the request identity. Updating the same item with new details
    // must not start another details request and create a render loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, autoPlay]);

  // TMDB anime entries can be enriched with an exact AniList/MAL mapping.
  // Non-exact search matches are ignored by findAniListMapping.
  useEffect(() => {
    if (!item || item.type !== 'anime' || item.anilistId) return;
    let active = true;
    findAniListMapping(item)
      .then((mapping) => {
        if (!active || !mapping) return;
        onItemUpdated({ ...item, ...mapping });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // TMDB TV details contain season summaries; the season endpoint contains
  // the actual episode names, numbers, air dates, and still artwork.
  useEffect(() => {
    if (
      !item ||
      getProviderMediaType(item) !== 'tv' ||
      !canPlayItem(item) ||
      (item.episodes && item.episodes.length > 0)
    ) {
      setSeasonEpisodes([]);
      setEpisodesContext(null);
      setEpisodesLoading(false);
      return;
    }

    let active = true;
    setEpisodesLoading(true);
    setEpisodesContext(null);
    fetchTmdbSeason(item, selectedSeason)
      .then((episodes) => {
        if (!active) return;
        setSeasonEpisodes(episodes ?? []);
        setEpisodesContext(`${item.id}:${selectedSeason}`);
        setEpisodesLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSeasonEpisodes([]);
        setEpisodesContext(null);
        setEpisodesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [item, selectedSeason]);

  if (!item) return null;

  // Details can reveal a mature certification after the list page was loaded.
  // Use the merged item for both the UI and the playback guard.
  const activeDetails = details && detailsItemId === item.id ? details : null;
  const displayItem = activeDetails ? applyTmdbDetails(item, activeDetails) : item;
  const matureBlocked = isMatureItem(displayItem) && !adultUnlocked;
  const hasExternalRatingSource = Boolean(
    displayItem.tmdbId || displayItem.metadataSource === 'tmdb' || displayItem.metadataSource === 'anilist'
  );
  const ratingCheckPending =
    hasExternalRatingSource &&
    !displayItem.ratingVerified &&
    !displayItem.isAdult &&
    (detailsLoading || detailsCheckedItemId !== item.id);
  const ratingUnknown =
    hasExternalRatingSource &&
    !displayItem.ratingVerified &&
    !displayItem.isAdult &&
    !ratingCheckPending;
  const playbackRatingBlocked = ratingUnknown && !adultProfile;
  const certifiedMatureRating =
    displayItem.ratingVerified &&
    (displayItem.rating === 'R' || displayItem.rating === 'NC-17' || displayItem.rating === 'TV-MA');
  const showAdultFlagNote = displayItem.isAdult && !certifiedMatureRating;
  const ratingStatusNote = showAdultFlagNote
    ? displayItem.ratingVerified
      ? '18+ metadata flag'
      : '18+ metadata flag; certification unavailable'
    : !displayItem.ratingVerified
    ? ratingCheckPending
      ? 'details pending'
      : 'certification unavailable'
    : '';

  if (matureBlocked) {
    return (
      <AnimatePresence>
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl border border-red-500/25 bg-[#11131d] p-7 text-center shadow-2xl"
            initial={{ scale: 0.96, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(event) => event.stopPropagation()}
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-red-300" />
            <h2 className="mt-4 font-display text-2xl font-black text-white">18+ confirmation required</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/60">
              {displayItem.ratingVerified
                ? `${displayItem.title} is rated ${displayItem.rating} by the available metadata.`
                : `${displayItem.title} has mature or explicit 18+ metadata.`}{' '}
              Unlock adult access before viewing or playing it.
            </p>
            <button
              type="button"
              onClick={onRequestAdultAccess}
              className="mt-6 w-full rounded-xl bg-red-500 px-4 py-3 text-sm font-bold text-white hover:bg-red-400"
            >
              Confirm Adult Access
            </button>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-white/70 hover:bg-white/10"
            >
              Back to catalog
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    );
  }

  const similar = getSimilarItems(displayItem, catalog, 4);
  const displayScore = activeDetails?.voteAverage ?? displayItem.score;
  const displayOverview = activeDetails?.overview ?? displayItem.description;
  const displayDuration = activeDetails?.runtime ?? displayItem.duration;
  const displayGenres = activeDetails?.genres?.length ? activeDetails.genres : displayItem.genres;
  const availableProviders = (['bingeapi', 'vidlink', 'vidhawk'] as const).filter((source) =>
    canPlayWithProvider(displayItem, source)
  );
  const activeProvider = availableProviders.includes(provider)
    ? provider
    : availableProviders[0];
  const playable =
    availableProviders.length > 0 && !ratingCheckPending && !playbackRatingBlocked;
  const playerUrl =
    isPlaying && playable && activeProvider
      ? buildPlayerUrl(displayItem, {
          season: selectedSeason,
          episode: selectedEp,
          provider: activeProvider,
          audioMode,
        })
      : null;
  const displayEpisodes: Episode[] =
    displayItem.episodes && displayItem.episodes.length > 0
      ? displayItem.episodes
      : episodesContext === `${item.id}:${selectedSeason}`
      ? seasonEpisodes
      : [];
  const isTv = getProviderMediaType(displayItem) === 'tv';
  const canChooseAudio = availableProviders.some((source) => source === 'vidlink' || source === 'vidhawk');

  const handlePlay = () => {
    if (ratingCheckPending || playbackRatingBlocked) return;
    if (activeProvider && activeProvider !== provider) setProvider(activeProvider);
    setIsPlaying(true);
    if (playable && !isTv) {
      onWatch(displayItem, undefined, undefined);
    } else if (playable) {
      onWatch(displayItem, selectedEp, selectedSeason);
    }
  };

  const handleEpisodeSelect = (episodeNumber: number) => {
    if (ratingCheckPending || playbackRatingBlocked) return;
    if (activeProvider && activeProvider !== provider) setProvider(activeProvider);
    setSelectedEp(episodeNumber);
    setIsPlaying(true);
    if (playable) onWatch(displayItem, episodeNumber, selectedSeason);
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
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onClose();
            }}
            className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-black"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Full movie/episode iframe player. Trailers are never a fallback. */}
          <div className="relative h-64 w-full overflow-hidden bg-black sm:h-[400px]">
            {isPlaying ? (
              playerUrl ? (
                <iframe
                  key={playerUrl}
                  src={playerUrl}
                  title={`${displayItem.title} ${isTv ? `season ${selectedSeason} episode ${selectedEp}` : 'movie'} player`}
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
                    No supported iframe source is available for this title with the selected provider.
                    Local demo entries need a real provider ID; AniList-only titles need a MAL/AniList ID
                    for VidLink or VidHawk.
                  </p>
                  <button
                    type="button"
                    onClick={closePlayer}
                    className="mt-5 inline-flex items-center gap-2 rounded bg-white px-4 py-2 text-xs font-bold text-black"
                  >
                    Back to details
                  </button>
                </div>
              )
            ) : (
              <>
                <PosterArt item={displayItem} variant="backdrop" className="h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <Star className="h-3.5 w-3.5 fill-emerald-400" />
                      {displayScore > 0 ? `${displayScore}/10` : 'Not rated'}
                      {activeDetails?.voteCount ? ` (${activeDetails.voteCount.toLocaleString()} votes)` : ''}
                    </span>
                    <span className="rounded border border-white/25 px-1.5 py-0.5 text-[11px] text-white/90">
                      {displayItem.rating}{showAdultFlagNote ? ' · 18+' : ''}
                    </span>
                    <span className="text-white/75">
                      {displayItem.year || 'TBA'} · {displayDuration || 'Duration not listed'}
                    </span>
                  </div>
                  <h2 className="font-display text-3xl font-black text-white drop-shadow sm:text-5xl">
                    {displayItem.title}
                  </h2>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handlePlay}
                      disabled={ratingCheckPending || playbackRatingBlocked}
                      className="inline-flex items-center gap-2 rounded bg-white px-6 py-2.5 text-sm font-bold text-black transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Play className="h-4 w-4 fill-black" />
                      {ratingCheckPending
                        ? 'Checking rating…'
                        : playbackRatingBlocked
                        ? 'Rating unavailable'
                        : playable
                        ? 'Watch Now'
                        : 'Play'}
                    </button>
                    {availableProviders.length > 1 && (
                      <div
                        className="flex flex-wrap items-center gap-1 rounded border border-white/15 bg-black/40 p-1"
                        aria-label="Playback source"
                      >
                        <span className="px-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                          Source
                        </span>
                        {availableProviders.map((source) => (
                          <button
                            type="button"
                            key={source}
                            onClick={() => setProvider(source)}
                            className={`rounded px-2.5 py-1 text-[11px] font-bold transition ${
                              activeProvider === source
                                ? 'bg-[#ec4899] text-black'
                                : 'text-white/65 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {PROVIDER_LABELS[source]}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(displayItem.id)}
                      className="inline-flex items-center gap-2 rounded border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      {inWatchlist ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                      {inWatchlist ? 'In My List' : 'My List'}
                    </button>
                    {displayItem.type === 'anime' && canChooseAudio && (
                      <div
                        className="flex rounded border border-white/15 bg-black/50 p-0.5"
                        title="The provider may not offer both tracks for every episode"
                      >
                        {(['SUB', 'DUB'] as const).map((mode) => (
                          <button
                            type="button"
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
                  {(ratingCheckPending || playbackRatingBlocked) && (
                    <p className="mt-3 max-w-2xl text-[11px] leading-relaxed text-amber-200/75">
                      {ratingCheckPending
                        ? 'Checking the source maturity rating before enabling playback.'
                        : 'This profile is under 18 and the metadata rating is unavailable. Adult access is required for unknown-rated external titles.'}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Details body */}
          <div className="space-y-6 p-6 sm:p-8">
            {isPlaying && (
              <button
                type="button"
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
                <p><span className="text-white/45">Genres:</span> {displayGenres.join(', ') || 'Not listed'}</p>
                <p><span className="text-white/45">Release Year:</span> {displayItem.year || 'TBA'}</p>
                <p>
                  <span className="text-white/45">Rating:</span> {displayItem.rating}
                  {hasExternalRatingSource && ratingStatusNote && (
                    <span className="text-white/40"> · {ratingStatusNote}</span>
                  )}
                </p>
                <p><span className="text-white/45">Duration / seasons:</span> {displayDuration || 'Not listed'}</p>
                {displayItem.seasons !== undefined && (
                  <p><span className="text-white/45">Seasons:</span> {displayItem.seasons}</p>
                )}
                {displayItem.episodeCount !== undefined && (
                  <p><span className="text-white/45">Episodes:</span> {displayItem.episodeCount}</p>
                )}
              </div>
            </div>

            {/* Real cast and characters when TMDB supplies them. */}
            {activeDetails?.cast && activeDetails.cast.length > 0 && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Users className="h-4 w-4 text-white/65" />
                  <h3 className="font-display text-base font-bold text-white">Cast & Characters</h3>
                </div>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                  {activeDetails.cast.map((actor) => (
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
                        <p className="line-clamp-1 text-[11px] font-bold text-white">{actor.name}</p>
                        <p className="line-clamp-1 text-[10px] text-white/55">{actor.character}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Local episodes or real TMDB season episodes with stills. */}
            {isTv && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">Episodes</h3>
                    {displayItem.episodeCount !== undefined && (
                      <p className="mt-1 text-[11px] text-white/45">{displayItem.episodeCount} reported by metadata</p>
                    )}
                  </div>
                  {activeDetails?.seasons && activeDetails.seasons.length > 0 && (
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
                        {activeDetails.seasons.map((season) => (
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
                        type="button"
                        key={ep.number}
                        onClick={() => handleEpisodeSelect(ep.number)}
                        className="flex w-full items-center gap-3 rounded-lg border border-white/5 bg-white/[0.03] p-3 text-left transition hover:bg-white/[0.08] sm:gap-4"
                      >
                        <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-md bg-white/5 sm:h-24 sm:w-40">
                          {ep.stillUrl ? (
                            <img
                              src={ep.stillUrl}
                              alt={`${ep.title} episode still`}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/25">
                              <Play className="h-6 w-6" />
                            </div>
                          )}
                          <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            E{ep.number}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white">
                            {ep.number}. {ep.title}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/55">{ep.synopsis}</p>
                          {ep.airDate && (
                            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-white/40">
                              <Calendar className="h-3 w-3" /> {ep.airDate}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-xs text-white/50">{ep.duration || 'Episode'}</span>
                      </button>
                    ))}
                  </div>
                ) : episodesLoading ? (
                  <p className="text-xs text-white/50">Loading real episode metadata and artwork…</p>
                ) : (
                  <p className="text-xs leading-relaxed text-white/50">
                    Episode details and stills are not available from this metadata source. Use the
                    player&apos;s episode selector when the provider supports it.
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
                    type="button"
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
