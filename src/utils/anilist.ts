import type { MediaItem, MaturityRating } from '../types';
import { fetchWithTimeout, wait } from './http';
import { safeMediaUrl } from './media';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

const MEDIA_FIELDS = `
  id
  idMal
  title { english romaji native }
  description(asHtml: false)
  coverImage { large medium }
  bannerImage
  startDate { year month day }
  episodes
  duration
  averageScore
  genres
  isAdult
  format
  season
  seasonYear
  nextAiringEpisode { airingAt episode }
`;

interface AniListTitle {
  english?: string | null;
  romaji?: string | null;
  native?: string | null;
}

interface AniListMedia {
  id: number;
  idMal?: number | null;
  title?: AniListTitle | null;
  description?: string | null;
  coverImage?: { large?: string | null; medium?: string | null } | null;
  bannerImage?: string | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  episodes?: number | null;
  duration?: number | null;
  averageScore?: number | null;
  genres?: string[] | null;
  isAdult?: boolean | null;
  format?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  nextAiringEpisode?: { airingAt?: number | null; episode?: number | null } | null;
}

interface AniListPageResponse {
  data?: {
    Page?: {
      pageInfo?: {
        currentPage?: number;
        lastPage?: number | null;
        hasNextPage?: boolean;
        total?: number | null;
      };
      media?: AniListMedia[] | null;
    };
  };
  errors?: Array<{ message?: string }>;
}

export interface AniListCatalogPage {
  items: MediaItem[];
  page: number;
  totalPages: number;
  hasNextPage: boolean;
  totalResults: number;
}

const PALETTES: Array<[string, string, string]> = [
  ['#f47521', '#27272a', '#141414'],
  ['#8b5cf6', '#18181b', '#141414'],
  ['#ec4899', '#1f1f1f', '#141414'],
  ['#0ea5e9', '#18181b', '#141414'],
];

export function normalizeTitle(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanDescription(value?: string | null): string {
  if (typeof value !== 'string' || !value) return 'No synopsis is available for this title yet.';
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function titleCase(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function positiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function mapAniListItem(raw: AniListMedia | null | undefined): MediaItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = [raw.title?.english, raw.title?.romaji, raw.title?.native].find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0
  );
  if (!title || !positiveInteger(raw.id)) return null;

  const isMovie = raw.format === 'MOVIE';
  const isAdult = Boolean(raw.isAdult);
  // AniList's isAdult flag is an explicit 18+ signal, not a US certification.
  // Keep the certification unknown instead of inventing R or TV-MA.
  const rating: MaturityRating = 'NR';
  const sourceGenres = Array.isArray(raw.genres)
    ? raw.genres.filter((genre): genre is string => typeof genre === 'string' && genre.length > 0)
    : [];
  const genres = Array.from(new Set(['Anime', ...sourceGenres])).slice(0, 5);
  const seasonLabel =
    typeof raw.season === 'string' && raw.season && positiveInteger(raw.seasonYear)
      ? `${titleCase(raw.season)} ${raw.seasonYear}`
      : undefined;
  const nextAiringAt = positiveInteger(raw.nextAiringEpisode?.airingAt)
    ? raw.nextAiringEpisode.airingAt
    : undefined;
  const nextEpisodeNumber = positiveInteger(raw.nextAiringEpisode?.episode)
    ? raw.nextAiringEpisode.episode
    : undefined;
  const episodeCount = positiveInteger(raw.episodes) ? raw.episodes : undefined;
  const episodeMinutes = positiveInteger(raw.duration) ? raw.duration : undefined;
  // AniList duration is minutes per episode. It is not an episode count.
  const duration = isMovie
    ? episodeMinutes
      ? formatMinutes(episodeMinutes)
      : ''
    : episodeCount
    ? `${episodeCount} episodes`
    : episodeMinutes
    ? `${formatMinutes(episodeMinutes)} per episode`
    : '';
  const year = positiveInteger(raw.startDate?.year) ? raw.startDate.year : 0;
  const score =
    typeof raw.averageScore === 'number' && Number.isFinite(raw.averageScore)
      ? Number((Math.max(0, Math.min(100, raw.averageScore)) / 10).toFixed(1))
      : 0;

  return {
    id: `anilist_${raw.id}`,
    anilistId: raw.id,
    malId: positiveInteger(raw.idMal) ? raw.idMal : undefined,
    // These items have no TMDB id or TMDB media type until an exact mapping.
    // The generic route category still lets VidLink/VidHawk select TV routes.
    providerMediaType: isMovie ? 'movie' : 'tv',
    metadataSource: 'anilist',
    title,
    tagline: seasonLabel || (isMovie ? 'Anime movie · AniList' : 'Anime · AniList'),
    description: cleanDescription(raw.description),
    type: 'anime',
    genres,
    year,
    rating,
    ratingVerified: false,
    isAdult,
    minAge: isAdult ? 18 : 13,
    isKidsSafe: false,
    score,
    duration,
    episodeCount,
    seasons: undefined,
    seasonLabel,
    nextAiringAt,
    nextEpisodeNumber,
    dolbyAtmos: false,
    resolution: 'Unknown',
    cast: [],
    palette: PALETTES[raw.id % PALETTES.length],
    motif: 'grid',
    posterUrl:
      safeMediaUrl(raw.coverImage?.large) || safeMediaUrl(raw.coverImage?.medium) || undefined,
    backdropUrl:
      safeMediaUrl(raw.bannerImage) || safeMediaUrl(raw.coverImage?.large) || undefined,
    // Do not claim SUB/DUB or a weekly simulcast without source data.
    subDub: undefined,
    simulcastDay: undefined,
  };
}

async function requestAniList<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetchWithTimeout(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    });

    if (response.status === 429 && attempt < 2) {
      const retryAfter = response.headers.get('Retry-After');
      const reset = response.headers.get('X-RateLimit-Reset');
      const retryValue = retryAfter ?? reset;
      const retrySeconds = retryValue?.trim() ? Number(retryValue) : Number.NaN;
      const delay = Number.isFinite(retrySeconds)
        ? Math.min(5_000, Math.max(250, retrySeconds * 1_000))
        : 500 * 2 ** attempt;
      await wait(delay);
      continue;
    }

    if (!response.ok) {
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        const reset = response.headers.get('X-RateLimit-Reset');
        const retry = retryAfter ?? reset;
        throw new Error(`AniList rate limit reached${retry ? `; retry after ${retry}` : ''}`);
      }
      throw new Error(`AniList request failed (${response.status})`);
    }
    const payload = (await response.json()) as T & { errors?: Array<{ message?: string }> };
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('AniList returned an invalid response');
    }
    if (payload.errors?.length) {
      throw new Error(payload.errors[0].message || 'AniList returned an error');
    }
    return payload;
  }
  throw new Error('AniList request failed');
}

/** Fetch one page of real AniList anime metadata (maximum 50 per page). */
export async function fetchAniListCatalogPage({
  page = 1,
  perPage = 50,
  search = '',
  adultOnly = false,
}: {
  page?: number;
  perPage?: number;
  search?: string;
  adultOnly?: boolean;
} = {}): Promise<AniListCatalogPage> {
  const requestedPage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const safePerPage = Number.isFinite(perPage)
    ? Math.min(50, Math.max(1, Math.floor(perPage)))
    : 50;
  // AniList limits Page depth to 5,000 entries. Cap before requesting too.
  const maxDepthPage = Math.max(1, Math.floor(5000 / safePerPage));
  if (requestedPage > maxDepthPage) {
    // Do not silently clamp a deep request to the last page: callers would
    // otherwise receive duplicate entries while another provider keeps paging.
    return {
      items: [], page: requestedPage, totalPages: maxDepthPage,
      hasNextPage: false, totalResults: 0,
    };
  }
  const safePage = requestedPage;
  const query = `
    query ($page: Int, $perPage: Int, $search: String, $isAdult: Boolean) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { currentPage lastPage hasNextPage total }
        media(
          type: ANIME
          search: $search
          isAdult: $isAdult
          sort: [${search.trim() ? 'SEARCH_MATCH' : 'POPULARITY_DESC'}]
        ) { ${MEDIA_FIELDS} }
      }
    }
  `;
  const payload = await requestAniList<AniListPageResponse>(query, {
    page: safePage,
    perPage: safePerPage,
    search: search.trim() || null,
    // General browsing excludes explicit metadata as well as filtering it in
    // the UI. Only the dedicated adult browser requests true.
    isAdult: adultOnly ? true : false,
  });
  const pageData = payload.data?.Page;
  if (!pageData) throw new Error('AniList returned no page data');
  const mappedItems = (Array.isArray(pageData.media) ? pageData.media : [])
    .map(mapAniListItem)
    .filter((item): item is MediaItem => Boolean(item));
  const reportedLastPage = positiveInteger(pageData.pageInfo?.lastPage)
    ? pageData.pageInfo.lastPage
    : Boolean(pageData.pageInfo?.hasNextPage)
    ? safePage + 1
    : safePage;
  const reportedPage = positiveInteger(pageData.pageInfo?.currentPage)
    ? Math.min(maxDepthPage, pageData.pageInfo.currentPage)
    : safePage;
  const inRange = reportedPage === safePage && reportedLastPage >= safePage;
  const items = inRange ? mappedItems : [];
  const hasNextPage =
    inRange && Boolean(pageData.pageInfo?.hasNextPage) && safePage < maxDepthPage;
  const total =
    typeof pageData.pageInfo?.total === 'number' &&
    Number.isFinite(pageData.pageInfo.total) &&
    pageData.pageInfo.total >= 0
      ? pageData.pageInfo.total
      : items.length;

  return {
    items,
    page: reportedPage,
    totalPages: Math.min(maxDepthPage, reportedLastPage),
    hasNextPage,
    totalResults: total,
  };
}

/**
 * Resolve an exact title match to AniList/MAL ids for a TMDB anime item.
 * Ambiguous or non-exact matches are deliberately not used for playback.
 */
export async function findAniListMapping(
  item: Pick<MediaItem, 'title' | 'anilistId' | 'malId'> & Partial<Pick<MediaItem, 'year'>>
): Promise<{ anilistId: number; malId?: number } | null> {
  if (positiveInteger(item.anilistId)) {
    return { anilistId: item.anilistId, malId: positiveInteger(item.malId) ? item.malId : undefined };
  }
  if (positiveInteger(item.malId)) {
    const query = `query ($idMal: Int) { Media(idMal: $idMal, type: ANIME) { id idMal } }`;
    const payload = await requestAniList<{
      data?: { Media?: { id: number; idMal?: number | null } | null };
    }>(query, { idMal: item.malId });
    const media = payload.data?.Media;
    return media && positiveInteger(media.id)
      ? { anilistId: media.id, malId: positiveInteger(media.idMal) ? media.idMal : item.malId }
      : null;
  }

  const query = `
    query ($search: String) {
      Media(search: $search, type: ANIME) {
        id idMal title { english romaji native } startDate { year }
      }
    }
  `;
  const payload = await requestAniList<{
    data?: { Media?: AniListMedia | null };
  }>(query, { search: item.title });
  const media = payload.data?.Media;
  if (!media || !positiveInteger(media.id)) return null;
  const wanted = normalizeTitle(item.title);
  const candidates = [media.title?.english, media.title?.romaji, media.title?.native]
    .filter((title): title is string => typeof title === 'string' && title.length > 0)
    .map(normalizeTitle);
  if (!wanted || !candidates.includes(wanted)) return null;
  // If both sources know a year, never use a same-title different-year match.
  if (positiveInteger(item.year) && positiveInteger(media.startDate?.year) && item.year !== media.startDate.year) {
    return null;
  }
  return { anilistId: media.id, malId: positiveInteger(media.idMal) ? media.idMal : undefined };
}
