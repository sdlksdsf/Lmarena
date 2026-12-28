import type { MediaItem } from '../types';
import { fetchAniListCatalogPage } from './anilist';
import { enrichTmdbItemsWithDetails, fetchTmdbCatalogPage } from './tmdb';

export interface CatalogPageResult {
  page: number;
  items: MediaItem[];
  totalPages: number;
  totalResults: number;
  succeeded: boolean;
  partial: boolean;
}

export interface CatalogBatchResult {
  page: number;
  items: MediaItem[];
  totalPages: number;
  totalResults: number;
  succeeded: boolean;
  partial: boolean;
  failed: boolean;
  cancelled: boolean;
}

export interface CatalogFetchOptions {
  /** Verify TMDB list candidates before exposing them to age-tier filtering. */
  verifyRatings?: boolean;
}

/** Fetch both metadata providers for one page without throwing away a healthy source. */
export async function fetchCatalogPage(
  page: number,
  query = '',
  options: CatalogFetchOptions = {}
): Promise<CatalogPageResult> {
  const [tmdbResult, anilistResult] = await Promise.allSettled([
    fetchTmdbCatalogPage({ page, query }),
    fetchAniListCatalogPage({ page, search: query, perPage: 50 }),
  ]);

  const items: MediaItem[] = [];
  let totalPages = 1;
  let totalResults = 0;
  let succeeded = false;

  if (tmdbResult.status === 'fulfilled') {
    let tmdbItems = tmdbResult.value.items;
    if (options.verifyRatings && tmdbItems.length > 0) {
      try {
        tmdbItems = await enrichTmdbItemsWithDetails(tmdbItems);
      } catch {
        // Keep the original list observations. The UI treats unverified external
        // ratings conservatively rather than dropping a healthy provider page.
      }
    }
    items.push(...tmdbItems);
    totalPages = Math.max(totalPages, tmdbResult.value.totalPages);
    totalResults += tmdbResult.value.totalResults;
    succeeded = true;
  }
  if (anilistResult.status === 'fulfilled') {
    items.push(...anilistResult.value.items);
    totalPages = Math.max(totalPages, anilistResult.value.totalPages);
    totalResults += anilistResult.value.totalResults;
    succeeded = true;
  }

  return {
    page,
    items,
    totalPages,
    totalResults,
    succeeded,
    partial: succeeded && (tmdbResult.status === 'rejected' || anilistResult.status === 'rejected'),
  };
}

/**
 * Fetch a bounded number of pages sequentially. The cancellation callback lets
 * a newer search invalidate the remaining pages without issuing more requests.
 */
export async function fetchCatalogBatch(
  page: number,
  query = '',
  pageCount = 1,
  isCancelled: () => boolean = () => false,
  options: CatalogFetchOptions = {}
): Promise<CatalogBatchResult> {
  const batchSize = Math.min(10, Math.max(1, Math.floor(pageCount) || 1));
  const items: MediaItem[] = [];
  let lastSuccessfulPage = page;
  let totalPages = 1;
  let totalResults = 0;
  let succeeded = false;
  let partial = false;
  let failed = false;

  for (let offset = 0; offset < batchSize; offset += 1) {
    if (isCancelled()) {
      return { page: lastSuccessfulPage, items, totalPages, totalResults, succeeded, partial, failed, cancelled: true };
    }
    const currentPage = page + offset;
    if (succeeded && currentPage > totalPages) break;

    const result = await fetchCatalogPage(currentPage, query, options);
    if (isCancelled()) {
      return { page: lastSuccessfulPage, items, totalPages, totalResults, succeeded, partial, failed, cancelled: true };
    }
    if (!result.succeeded) {
      failed = true;
      break;
    }
    if (result.totalPages < currentPage && result.items.length === 0) break;

    succeeded = true;
    partial = partial || result.partial;
    items.push(...result.items);
    totalPages = Math.max(totalPages, result.totalPages);
    totalResults += result.totalResults;
    lastSuccessfulPage = currentPage;
    if (currentPage >= totalPages) break;
  }

  return { page: lastSuccessfulPage, items, totalPages, totalResults, succeeded, partial, failed, cancelled: false };
}
