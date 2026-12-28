import type { MediaItem } from '../types';

export type AdultSectionId = 'movies' | 'series' | 'anime' | 'other';

/**
 * Only source-supplied genre tags can place a title in Other Mature. We do not
 * infer an adult genre from a title, artwork, or playback route.
 */
function hasOtherMatureGenre(item: Pick<MediaItem, 'genres'>): boolean {
  if (!Array.isArray(item.genres)) return false;
  return item.genres.some((genre) => {
    if (typeof genre !== 'string') return false;
    const normalized = genre.trim().toLowerCase();
    return normalized === 'other' || normalized.includes('adult') || normalized.includes('mature');
  });
}

/** Assign each mature title to one display section without duplicating it. */
export function getAdultSection(
  item: Pick<MediaItem, 'type' | 'genres'>
): AdultSectionId {
  if (hasOtherMatureGenre(item)) return 'other';
  if (item.type === 'movie') return 'movies';
  if (item.type === 'series') return 'series';
  if (item.type === 'anime') return 'anime';
  return 'other';
}
