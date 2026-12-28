import type { MediaItem } from '../types';

/**
 * BingeAPI is an iframe player, not a metadata API. It accepts a TMDB or IMDb
 * id and uses the TV route for TV shows (including anime series).
 *
 * Docs: https://bingeapi.com/docs/
 */
export const BINGEAPI_BASE_URL = 'https://bingeapi.st';
export const DEFAULT_EMBED_SERVERS = '80,85,81,87,91,82,93,95,86,96,84,88,94,92';

export interface PlayerPosition {
  season?: number;
  episode?: number;
}

function positiveInteger(value: number | undefined, fallback: number): number {
  return Number.isFinite(value) && (value as number) >= 1
    ? Math.floor(value as number)
    : fallback;
}

/** Return the identifier expected by the embed provider. */
export function getProviderId(
  item: Pick<MediaItem, 'id' | 'tmdbId' | 'imdbId'>
): string | null {
  if (item.imdbId && /^tt\d+$/.test(item.imdbId)) return item.imdbId;
  if (item.tmdbId && Number.isSafeInteger(item.tmdbId) && item.tmdbId > 0) {
    return String(item.tmdbId);
  }

  // Older catalog entries only have the TMDB id encoded in their local id.
  const match = /^tmdb_(\d+)$/.exec(item.id);
  return match ? match[1] : null;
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

/** Build a player URL without ever sending demo/local ids to the provider. */
export function buildBingeEmbedUrl(
  item: MediaItem,
  position: PlayerPosition = {}
): string | null {
  const id = getProviderId(item);
  if (!id) return null;

  // These are the options from the supplied embed, plus explicit autoplay.
  // URLSearchParams is deliberately not used here so the server list remains
  // readable in the generated URL and exactly matches the provider example.
  const query = `color=ec4899&theme=dark&servers=${DEFAULT_EMBED_SERVERS}&autoplay=1`;

  if (getProviderMediaType(item) === 'movie') {
    return `${BINGEAPI_BASE_URL}/embed/movie/${encodeURIComponent(id)}?${query}`;
  }

  const season = positiveInteger(position.season, 1);
  const episode = positiveInteger(position.episode, 1);
  return `${BINGEAPI_BASE_URL}/embed/tv/${encodeURIComponent(id)}/${season}/${episode}?${query}`;
}

export function canPlayItem(item: MediaItem): boolean {
  return buildBingeEmbedUrl(item) !== null;
}
