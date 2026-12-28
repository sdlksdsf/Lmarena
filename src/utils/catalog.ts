import type { MediaItem } from '../types';
import { normalizeTitle } from './anilist';
import { mergeRatingStates, ratingStateFromItem } from './ratings';

export { hasExternalMetadata, isMatureItem, isExternalRatingUnverified, ratingDisplayLabel } from './ratings';

function providerType(item: MediaItem): 'movie' | 'tv' {
  const compound = /^tmdb_(?:(movie|tv|series)_)?\d+$/.exec(item.id);
  if (compound?.[1]) return compound[1] === 'movie' ? 'movie' : 'tv';
  return item.tmdbMediaType ?? item.providerMediaType ?? (item.type === 'movie' ? 'movie' : 'tv');
}

function validId(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0;
}

function sameTitleAndYear(a: MediaItem, b: MediaItem): boolean {
  const titleA = normalizeTitle(a.title);
  const titleB = normalizeTitle(b.title);
  if (!titleA || titleA !== titleB) return false;
  if (providerType(a) !== providerType(b)) return false;
  // A missing year is not evidence of a match. Provider IDs can still merge
  // records when one record lacks a date, but title matching cannot.
  return a.year > 0 && b.year > 0 && a.year === b.year;
}

function compatibleProviderIds(a: MediaItem, b: MediaItem): boolean {
  if (validId(a.tmdbId) && validId(b.tmdbId) && a.tmdbId !== b.tmdbId) return false;
  if (validId(a.anilistId) && validId(b.anilistId) && a.anilistId !== b.anilistId) return false;
  if (validId(a.malId) && validId(b.malId) && a.malId !== b.malId) return false;
  return true;
}

function sameProviderIdentity(a: MediaItem, b: MediaItem): boolean {
  if (!compatibleProviderIds(a, b)) return false;
  if (providerType(a) !== providerType(b)) return false;
  if (a.id === b.id) return true;
  if (validId(a.tmdbId) && validId(b.tmdbId) && a.tmdbId === b.tmdbId) return true;
  if (validId(a.anilistId) && validId(b.anilistId) && a.anilistId === b.anilistId) return true;
  if (validId(a.malId) && validId(b.malId) && a.malId === b.malId) return true;
  return false;
}

/** Merge two representations without discarding either provider's IDs. */
export function mergeMediaItems(existing: MediaItem, incoming: MediaItem): MediaItem {
  if (!compatibleProviderIds(existing, incoming) || providerType(existing) !== providerType(incoming)) {
    return existing;
  }

  // TMDB is the preferred source for TMDB playback and season details. AniList
  // remains the preferred source for AniList/MAL-only anime. When the same
  // source sends a detail update, prefer its richer/verified representation.
  const existingIsLocal = !existing.metadataSource || existing.metadataSource === 'local';
  const incomingIsExternal = incoming.metadataSource === 'tmdb' || incoming.metadataSource === 'anilist';
  const sameSourceUpdate =
    existing.metadataSource === incoming.metadataSource &&
    ((incoming.ratingVerified === true && existing.ratingVerified !== true) ||
      (incoming.seasons !== undefined && existing.seasons === undefined) ||
      (incoming.episodeCount !== undefined && existing.episodeCount === undefined) ||
      (Boolean(incoming.posterUrl) && !existing.posterUrl) ||
      (Boolean(incoming.backdropUrl) && !existing.backdropUrl));
  const primary =
    (existing.metadataSource === 'anilist' && incoming.metadataSource === 'tmdb') ||
    (existingIsLocal && incomingIsExternal) ||
    sameSourceUpdate
      ? incoming
      : existing;
  const secondary = primary === existing ? incoming : existing;
  const rating = mergeRatingStates(ratingStateFromItem(existing), ratingStateFromItem(incoming));

  return {
    ...secondary,
    ...primary,
    id: primary.id,
    tmdbId: validId(existing.tmdbId) ? existing.tmdbId : incoming.tmdbId,
    tmdbMediaType: existing.tmdbMediaType ?? incoming.tmdbMediaType,
    providerMediaType:
      primary.providerMediaType ??
      secondary.providerMediaType ??
      existing.tmdbMediaType ??
      incoming.tmdbMediaType,
    anilistId: validId(existing.anilistId) ? existing.anilistId : incoming.anilistId,
    malId: validId(existing.malId) ? existing.malId : incoming.malId,
    imdbId: existing.imdbId ?? incoming.imdbId,
    metadataSource: primary.metadataSource ?? secondary.metadataSource,
    title: primary.title || secondary.title,
    description:
      primary.description && !primary.description.startsWith('No synopsis')
        ? primary.description
        : secondary.description || primary.description,
    genres: primary.genres.length ? primary.genres : secondary.genres,
    year: primary.year || secondary.year,
    score: primary.score || secondary.score,
    duration: primary.duration || secondary.duration,
    seasons: primary.seasons ?? secondary.seasons,
    episodeCount: primary.episodeCount ?? secondary.episodeCount,
    posterUrl: primary.posterUrl ?? secondary.posterUrl,
    backdropUrl: primary.backdropUrl ?? secondary.backdropUrl,
    nextAiringAt: primary.nextAiringAt ?? secondary.nextAiringAt,
    nextEpisodeNumber: primary.nextEpisodeNumber ?? secondary.nextEpisodeNumber,
    seasonLabel: primary.seasonLabel ?? secondary.seasonLabel,
    simulcastDay: primary.simulcastDay ?? secondary.simulcastDay,
    subDub: primary.subDub ?? secondary.subDub,
    rating: rating.rating,
    minAge: rating.minAge,
    isAdult: rating.isAdult,
    ratingVerified: rating.verified,
    isKidsSafe: rating.isKidsSafe,
  };
}

/**
 * Append a metadata page and de-duplicate provider ids and exact title/year
 * matches. No local demo id is ever converted into a provider id here.
 */
export function mergeCatalogItems(current: MediaItem[], incoming: MediaItem[]): MediaItem[] {
  const deduplicate = (items: MediaItem[]): MediaItem[] => {
    const result: MediaItem[] = [];
    for (const item of items) {
      const index = result.findIndex((existing) => {
        if (sameProviderIdentity(existing, item)) return true;
        return sameTitleAndYear(existing, item) && compatibleProviderIds(existing, item);
      });
      if (index >= 0) result[index] = mergeMediaItems(result[index], item);
      else result.push(item);
    }
    return result;
  };

  const result = deduplicate([...current, ...incoming]);
  // A detail/mapping update can add an ID that matches an earlier item. Run a
  // second pass so those newly matched provider identities are not duplicated.
  return deduplicate(result);
}
