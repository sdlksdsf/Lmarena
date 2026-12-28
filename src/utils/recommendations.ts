import type { MediaItem, WatchHistoryEntry } from '../types';
import { isMatureItem } from './catalog';

/**
 * Filter catalog by Kids Mode and the profile's declared age.
 */
export function filterByAgeAndMode(
  items: MediaItem[],
  userAge: number,
  kidsMode: boolean,
  adultMode = false
): MediaItem[] {
  return items.filter((item) => {
    if (kidsMode) return item.isKidsSafe && item.minAge === 0 && !isMatureItem(item);
    if (isMatureItem(item)) return userAge >= 18 && adultMode;
    if (userAge < 13) return item.isKidsSafe && item.minAge <= userAge;
    return item.minAge <= userAge;
  });
}

/**
 * Smart recommendation engine using weighted genre, type, recency, and quality affinity
 * derived from the user's watch history and watchlist.
 */
export function getRecommendedItems(
  catalog: MediaItem[],
  history: WatchHistoryEntry[],
  watchlist: string[],
  limit = 10
): Array<{ item: MediaItem; matchScore: number }> {
  const watchedIds = new Set(history.map((h) => h.mediaId));
  const genreWeights = new Map<string, number>();
  const typeWeights = new Map<string, number>();

  const itemMap = new Map(catalog.map((i) => [i.id, i]));

  // Accumulate weights from watch history (more recent + higher progress = higher weight)
  history.forEach((entry, idx) => {
    const item = itemMap.get(entry.mediaId);
    if (!item) return;
    const recencyBoost = Math.max(0.4, 1.5 - idx * 0.12);
    const progressBoost = 0.5 + (entry.progress / 100) * 1.0;
    const weight = recencyBoost * progressBoost;

    typeWeights.set(item.type, (typeWeights.get(item.type) ?? 0) + weight * 1.4);
    item.genres.forEach((g) => {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + weight * 2.2);
    });
  });

  // Boost from watchlist items
  watchlist.forEach((id) => {
    const item = itemMap.get(id);
    if (!item) return;
    typeWeights.set(item.type, (typeWeights.get(item.type) ?? 0) + 1.0);
    item.genres.forEach((g) => {
      genreWeights.set(g, (genreWeights.get(g) ?? 0) + 1.6);
    });
  });

  const maxGenre = Math.max(1, ...Array.from(genreWeights.values()));
  const hasHistory = history.length > 0 || watchlist.length > 0;

  return catalog
    .filter((item) => !watchedIds.has(item.id) || catalog.length <= limit)
    .map((item) => {
      let affinity = 0;
      if (hasHistory) {
        const gScore =
          item.genres.reduce((sum, g) => sum + (genreWeights.get(g) ?? 0) / maxGenre, 0) /
          Math.max(1, item.genres.length);
        const tScore = (typeWeights.get(item.type) ?? 0) > 0 ? 0.25 : 0;
        affinity = gScore * 0.7 + tScore;
      } else {
        affinity = item.featured ? 0.55 : 0.35;
      }

      const quality = item.score / 10;
      const rawScore = affinity * 0.65 + quality * 0.35;
      const matchScore = Math.min(99, Math.max(72, Math.round(68 + rawScore * 31)));

      return { item, matchScore };
    })
    .sort((a, b) => b.matchScore - a.matchScore || b.item.score - a.item.score)
    .slice(0, limit);
}

/**
 * Find similar titles for the Detail Modal's "More Like This" section.
 */
export function getSimilarItems(target: MediaItem, catalog: MediaItem[], limit = 6): MediaItem[] {
  const targetGenres = new Set(target.genres);
  return catalog
    .filter((item) => item.id !== target.id)
    .map((item) => {
      const overlap = item.genres.filter((g) => targetGenres.has(g)).length;
      const sameType = item.type === target.type ? 1.5 : 0;
      return { item, score: overlap * 2 + sameType + item.score * 0.15 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item);
}
