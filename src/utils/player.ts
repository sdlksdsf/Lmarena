import type { MediaItem } from '../types';

/**
 * BingeAPI is an iframe player, not a metadata API. It accepts a TMDB or IMDb
 * id and uses the TV route for TV shows (including anime series).
 *
 * Docs: https://bingeapi.com/docs/
 */
export const BINGEAPI_BASE_URL = 'https://bingeapi.st';
export const DEFAULT_EMBED_SERVERS = '80,85,81,87,91,82,93,95,86,96,84,88,94,92';
export const VIDLINK_BASE_URL = 'https://vidlink.pro';

export type PlayerProvider = 'bingeapi' | 'vidlink';
export type AudioMode = 'SUB' | 'DUB';

export interface PlayerPosition {
  season?: number;
  episode?: number;
}

export interface PlayerOptions extends PlayerPosition {
  provider?: PlayerProvider;
  audioMode?: AudioMode;
}

function positiveInteger(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) && (value as number) >= 1
    ? Math.floor(value as number)
    : fallback;
}

/** Return a TMDB id, including ids from older catalog entries. */
export function getTmdbId(
  item: Pick<MediaItem, 'id' | 'tmdbId'>
): string | null {
  if (item.tmdbId && Number.isSafeInteger(item.tmdbId) && item.tmdbId > 0) {
    return String(item.tmdbId);
  }
  const match = /^tmdb_(\d+)$/.exec(item.id);
  return match ? match[1] : null;
}

/** Return the identifier expected by BingeAPI (TMDB or IMDb). */
export function getProviderId(
  item: Pick<MediaItem, 'id' | 'tmdbId' | 'imdbId'>
): string | null {
  if (item.imdbId && /^tt\d+$/.test(item.imdbId)) return item.imdbId;
  return getTmdbId(item);
}

/**
 * TMDB's display category and its API media type are not always the same.
 * For example, an animated movie can be displayed in the Anime hub while the
 * provider still needs the movie route.
 */
export function getProviderMediaType(
  item: Pick<MediaItem, 'type' | 'tmdbMediaType'>
): 'movie' | 'tv' {
  if (item.tmdbMediaType) return item.tmdbMediaType;
  return item.type === 'movie' ? 'movie' : 'tv';
}

/** Build a BingeAPI URL without sending demo/local ids to the provider. */
export function buildBingeEmbedUrl(
  item: MediaItem,
  position: PlayerPosition = {}
): string | null {
  const id = getProviderId(item);
  if (!id) return null;

  // These are the options from the supplied embed, plus explicit autoplay.
  // Keep the server list readable and exactly matching the provider example.
  const query = `color=ec4899&theme=dark&servers=${DEFAULT_EMBED_SERVERS}&autoplay=1`;

  if (getProviderMediaType(item) === 'movie') {
    return `${BINGEAPI_BASE_URL}/embed/movie/${encodeURIComponent(id)}?${query}`;
  }

  const season = positiveInteger(position.season, 1);
  const episode = positiveInteger(position.episode, 1);
  return `${BINGEAPI_BASE_URL}/embed/tv/${encodeURIComponent(id)}/${season}/${episode}?${query}`;
}

/**
 * Build a VidLink URL. Its movie/TV routes need a TMDB id. Anime series can
 * use the TV route; when a MAL id is present, use VidLink's dedicated anime
 * route so the selected SUB/DUB mode is honored.
 */
export function buildVidlinkEmbedUrl(
  item: MediaItem,
  position: PlayerPosition = {},
  audioMode: AudioMode = 'SUB'
): string | null {
  const query = 'primaryColor=ec4899&autoplay=true';
  const mediaType = getProviderMediaType(item);
  const tmdbId = getTmdbId(item);

  if (mediaType === 'movie') {
    if (!tmdbId) return null;
    return `${VIDLINK_BASE_URL}/movie/${encodeURIComponent(tmdbId)}?${query}`;
  }

  const episode = positiveInteger(position.episode, 1);
  const malId =
    item.type === 'anime' &&
    item.malId &&
    Number.isSafeInteger(item.malId) &&
    item.malId > 0
      ? String(item.malId)
      : null;

  if (malId) {
    const audio = audioMode === 'DUB' ? 'dub' : 'sub';
    return `${VIDLINK_BASE_URL}/anime/${malId}/${episode}/${audio}?fallback=true&${query}`;
  }

  if (!tmdbId) return null;
  const season = positiveInteger(position.season, 1);
  return `${VIDLINK_BASE_URL}/tv/${encodeURIComponent(tmdbId)}/${season}/${episode}?${query}`;
}

export function buildPlayerUrl(
  item: MediaItem,
  options: PlayerOptions = {}
): string | null {
  const provider = options.provider ?? 'bingeapi';
  if (provider === 'vidlink') {
    return buildVidlinkEmbedUrl(item, options, options.audioMode);
  }
  return buildBingeEmbedUrl(item, options);
}

export function canPlayWithProvider(item: MediaItem, provider: PlayerProvider): boolean {
  return buildPlayerUrl(item, { provider }) !== null;
}

export function canPlayItem(item: MediaItem): boolean {
  return canPlayWithProvider(item, 'bingeapi') || canPlayWithProvider(item, 'vidlink');
}
