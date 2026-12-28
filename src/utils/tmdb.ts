import type { MediaItem, MaturityRating } from '../types';
import { fetchWithTimeout } from './http';
import { tmdbImageUrl } from './media';
import {
  isAdultRatingObservation,
  mergeRatingStates,
  ratingFromCertification,
  ratingStateFromItem,
  type RatingState,
} from './ratings';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const MAX_TMDB_PAGE = 500;

// Keep credentials out of source control. The production project supplies this
// through its environment; local development uses .env (see .env.example).
export const DEFAULT_TMDB_KEY =
  (import.meta.env.VITE_TMDB_API_KEY as string | undefined)?.trim() || '';

export type CatalogKind = 'all' | 'movie' | 'tv' | 'anime';

export interface TmdbCatalogPage {
  items: MediaItem[];
  page: number;
  totalPages: number;
  totalResults: number;
}

interface TmdbResult {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  adult?: boolean;
  genre_ids?: number[];
  media_type?: 'movie' | 'tv';
  original_language?: string;
  imdb_id?: string;
}

interface TmdbPageResponse {
  results?: TmdbResult[];
  page?: number;
  total_pages?: number;
  total_results?: number;
}

const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  10769: 'Foreign',
  10771: 'Documentary',
  10772: 'War',
  10773: 'Western',
};

const PALETTES: Array<[string, string, string]> = [
  ['#e50914', '#1f1f1f', '#141414'],
  ['#b91c1c', '#27272a', '#141414'],
  ['#0ea5e9', '#18181b', '#141414'],
  ['#8b5cf6', '#18181b', '#141414'],
];

function imageUrl(path: unknown, size = 'w500'): string | undefined {
  return tmdbImageUrl(path, size);
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

interface CompoundTmdbId {
  id: number;
  type?: 'movie' | 'tv';
}

function parseCompoundTmdbId(value: string): CompoundTmdbId | null {
  const match = /^tmdb_(?:(movie|tv|series)_)?(\d+)$/.exec(value);
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return {
    id,
    type: match[1] === 'movie' ? 'movie' : match[1] ? 'tv' : undefined,
  };
}

export function getNumericTmdbId(item: Pick<MediaItem, 'id' | 'tmdbId'>): number {
  const explicitId = positiveInteger(item.tmdbId);
  if (explicitId) return explicitId;
  return parseCompoundTmdbId(item.id)?.id ?? Number.NaN;
}

function sourceTypeFromId(
  item: Pick<MediaItem, 'id' | 'tmdbMediaType' | 'providerMediaType' | 'type'>
): 'movie' | 'tv' {
  const compoundType = parseCompoundTmdbId(item.id)?.type;
  if (compoundType) return compoundType;
  if (item.tmdbMediaType) return item.tmdbMediaType;
  if (item.providerMediaType) return item.providerMediaType;
  return item.type === 'movie' ? 'movie' : 'tv';
}

function sourceTypeForResult(r: TmdbResult, fallbackType: 'movie' | 'tv'): 'movie' | 'tv' {
  if (r.media_type === 'tv' || r.media_type === 'movie') return r.media_type;
  if (r.title && !r.name) return 'movie';
  if (r.name && !r.title) return 'tv';
  return fallbackType;
}

function listRating(r: TmdbResult): RatingState {
  // List responses do not contain a certification. An adult flag is retained
  // as an 18+ signal, but is not presented as a verified US certification.
  return ratingFromCertification(null, { adult: r.adult === true });
}

function mapTmdbItem(
  r: TmdbResult,
  fallbackType: 'movie' | 'tv',
  rank?: number,
  forceAnime = false,
  featured = false
): MediaItem | null {
  if (!r || typeof r !== 'object') return null;
  const title = typeof r.title === 'string' && r.title ? r.title : typeof r.name === 'string' ? r.name : '';
  const id = positiveInteger(r.id);
  if (!title || !id) return null;

  const sourceType = sourceTypeForResult(r, fallbackType);
  const genreIds = Array.isArray(r.genre_ids)
    ? r.genre_ids.filter((genre): genre is number => typeof genre === 'number')
    : [];
  const isAnime = forceAnime || (genreIds.includes(16) && r.original_language === 'ja');
  const mediaType = isAnime ? 'anime' : sourceType === 'tv' ? 'series' : 'movie';
  const genres = genreIds.map((genre) => GENRE_MAP[genre]).filter((genre): genre is string => Boolean(genre));
  if (isAnime && !genres.includes('Anime')) genres.unshift('Anime');

  const dateStr = typeof r.release_date === 'string'
    ? r.release_date
    : typeof r.first_air_date === 'string'
    ? r.first_air_date
    : '';
  const parsedYear = dateStr ? Number.parseInt(dateStr.slice(0, 4), 10) : 0;
  const year = Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : 0;
  const rating = listRating(r);
  const firstSentence = typeof r.overview === 'string'
    ? r.overview.split(/(?<=[.!?])\s/)[0]
    : undefined;
  const voteAverage = typeof r.vote_average === 'number' && Number.isFinite(r.vote_average)
    ? Number(Math.max(0, Math.min(10, r.vote_average)).toFixed(1))
    : 0;

  return {
    // The source type is part of the ID so a movie and TV show can safely
    // share the same numeric TMDB id without colliding.
    id: `tmdb_${sourceType}_${id}`,
    tmdbId: id,
    tmdbMediaType: sourceType,
    providerMediaType: sourceType,
    imdbId: typeof r.imdb_id === 'string' && /^tt\d+$/.test(r.imdb_id) ? r.imdb_id : undefined,
    metadataSource: 'tmdb',
    title,
    tagline: firstSentence || (sourceType === 'tv' ? 'TV series · TMDB' : 'Movie · TMDB'),
    description: typeof r.overview === 'string' && r.overview
      ? r.overview
      : 'No synopsis is available for this title yet.',
    type: mediaType,
    genres,
    year,
    rating: rating.rating,
    ratingVerified: rating.verified,
    isAdult: rating.isAdult,
    score: voteAverage,
    duration: '',
    seasons: undefined,
    top10Rank: rank,
    featured,
    isKidsSafe: rating.isKidsSafe,
    minAge: rating.minAge,
    dolbyAtmos: false,
    resolution: 'Unknown',
    cast: [],
    palette: PALETTES[id % PALETTES.length],
    motif: 'grid',
    posterUrl: imageUrl(r.poster_path),
    backdropUrl: imageUrl(r.backdrop_path, 'w1280'),
    // Do not invent simulcast days, SUB/DUB availability, or stream quality.
    subDub: undefined,
    simulcastDay: undefined,
    seasonLabel: undefined,
  };
}

interface CatalogEndpoint {
  url: string;
  type: 'movie' | 'tv';
  forceAnime?: boolean;
  rank?: boolean;
}

function makeTmdbUrl(
  path: string,
  apiKey: string,
  page: number | null,
  params: Record<string, string> = {}
): string {
  const search = new URLSearchParams({
    api_key: apiKey,
    language: 'en-US',
    ...params,
  });
  if (page !== null) search.set('page', String(page));
  return `${TMDB_BASE}${path}?${search.toString()}`;
}

function catalogEndpoints(
  kind: CatalogKind,
  page: number,
  apiKey: string,
  query: string,
  adultOnly: boolean
): CatalogEndpoint[] {
  // General browsing must not download explicit metadata for Kids Mode or
  // underage profiles. The dedicated adult browser opts in explicitly.
  const common = { include_adult: adultOnly ? 'true' : 'false' };
  if (query) {
    const movie: CatalogEndpoint = {
      url: makeTmdbUrl('/search/movie', apiKey, page, { ...common, query }),
      type: 'movie',
    };
    const tv: CatalogEndpoint = {
      url: makeTmdbUrl('/search/tv', apiKey, page, { ...common, query }),
      type: 'tv',
    };
    if (kind === 'movie') return [movie];
    if (kind === 'tv') return [tv];
    // TMDB search has no genre filter. Anime-specific discovery is handled by
    // the dedicated endpoints below; AniList remains the primary anime search.
    return [movie, tv];
  }

  const movieParams: Record<string, string> = {
    ...common,
    sort_by: 'popularity.desc',
  };
  if (adultOnly) {
    // TMDB discover/movie supports certification filters. Discover/tv does
    // not expose equivalent certification parameters, so TV candidates are
    // verified through their details response instead.
    // Adult discovery is strictly NC-17 for movies. Verified R/17 titles stay
    // in the regular catalog through the normal discovery/detail path.
    movieParams.certification = 'NC-17';
    movieParams.certification_country = 'US';
    // TMDB documents certification filters together with `region` as well as
    // `certification_country`; supply both instead of relying on a partial filter.
    movieParams.region = 'US';
  }
  const movie: CatalogEndpoint = {
    url: makeTmdbUrl('/discover/movie', apiKey, page, movieParams),
    type: 'movie',
    rank: !adultOnly,
  };
  const tv: CatalogEndpoint = {
    url: makeTmdbUrl('/discover/tv', apiKey, page, { ...common, sort_by: 'popularity.desc' }),
    type: 'tv',
    rank: !adultOnly,
  };
  const animeTv: CatalogEndpoint = {
    url: makeTmdbUrl('/discover/tv', apiKey, page, {
      ...common,
      with_genres: '16',
      with_original_language: 'ja',
      sort_by: 'popularity.desc',
    }),
    type: 'tv',
    forceAnime: true,
  };
  const animeMovie: CatalogEndpoint = {
    url: makeTmdbUrl('/discover/movie', apiKey, page, {
      ...common,
      with_genres: '16',
      with_original_language: 'ja',
      sort_by: 'popularity.desc',
      ...(adultOnly
        ? { certification: 'NC-17', certification_country: 'US', region: 'US' }
        : {}),
    }),
    type: 'movie',
    forceAnime: true,
  };

  if (kind === 'movie') return [movie];
  if (kind === 'tv') return [tv];
  if (kind === 'anime') return [animeTv, animeMovie];
  return adultOnly ? [movie, tv] : [movie, tv, animeTv, animeMovie];
}

/** Fetch one page of TMDB metadata, on demand, with optional text search. */
export async function fetchTmdbCatalogPage({
  page = 1,
  kind = 'all',
  apiKey = DEFAULT_TMDB_KEY,
  query = '',
  adultOnly = false,
}: {
  page?: number;
  kind?: CatalogKind;
  apiKey?: string;
  query?: string;
  adultOnly?: boolean;
} = {}): Promise<TmdbCatalogPage> {
  const safePage = Number.isFinite(page) && page >= 1
    ? Math.min(MAX_TMDB_PAGE, Math.floor(page))
    : 1;
  if (!apiKey) throw new Error('TMDB API key is not configured');
  const normalizedQuery = query.trim();
  const endpoints = catalogEndpoints(kind, safePage, apiKey, normalizedQuery, adultOnly);
  const responses = await Promise.allSettled(
    endpoints.map(async (endpoint) => {
      const res = await fetchWithTimeout(endpoint.url);
      if (!res.ok) return null;
      const data: unknown = await res.json();
      return data && typeof data === 'object' ? (data as TmdbPageResponse) : null;
    })
  );

  const seen = new Set<string>();
  const items: MediaItem[] = [];
  let totalPages = 1;
  let totalResults = 0;
  let successfulRequests = 0;

  responses.forEach((response, index) => {
    if (
      response.status !== 'fulfilled' ||
      !response.value ||
      !Array.isArray(response.value.results)
    ) {
      return;
    }
    successfulRequests += 1;
    const data = response.value;
    const endpoint = endpoints[index];
    const reportedPages = positiveInteger(data.total_pages);
    totalPages = Math.max(totalPages, Math.min(MAX_TMDB_PAGE, reportedPages ?? safePage));
    if (typeof data.total_results === 'number' && Number.isFinite(data.total_results)) {
      totalResults += Math.max(0, data.total_results);
    }
    let rank = 1;
    for (const result of data.results ?? []) {
      if (!result || typeof result !== 'object') {
        rank += 1;
        continue;
      }
      const isRanked = Boolean(endpoint.rank && safePage === 1 && !normalizedQuery && rank <= 10);
      const mapped = mapTmdbItem(
        result,
        endpoint.type,
        isRanked ? rank : undefined,
        endpoint.forceAnime,
        Boolean(endpoint.rank && index === 0 && safePage === 1 && rank === 1 && !normalizedQuery)
      );
      if (mapped && !seen.has(mapped.id)) {
        seen.add(mapped.id);
        items.push(mapped);
      }
      rank += 1;
    }
  });

  if (successfulRequests === 0 && endpoints.length > 0) {
    throw new Error('TMDB metadata is unavailable');
  }
  return { items, page: safePage, totalPages, totalResults };
}

/** Backwards-compatible first-page helper for existing callers. */
export async function fetchTmdbCatalog(apiKey = DEFAULT_TMDB_KEY): Promise<MediaItem[]> {
  return (await fetchTmdbCatalogPage({ apiKey })).items;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl?: string;
}

export interface TmdbSeason {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  posterUrl?: string;
  backdropUrl?: string;
  airDate?: string;
}

export interface TmdbEpisode {
  number: number;
  title: string;
  synopsis: string;
  duration?: string;
  airDate?: string;
  stillUrl?: string;
}

export interface TmdbDetails {
  overview?: string;
  runtime?: string;
  voteAverage?: number;
  voteCount?: number;
  cast: CastMember[];
  genres?: string[];
  seasons?: TmdbSeason[];
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  rating?: MaturityRating;
  minAge?: number;
  ratingVerified?: boolean;
  isAdult?: boolean;
  posterUrl?: string;
  backdropUrl?: string;
  imdbId?: string;
}

function detailsRating(data: any, endpointType: 'movie' | 'tv'): RatingState {
  if (endpointType === 'movie') {
    const releases = Array.isArray(data.release_dates?.results) ? data.release_dates.results : [];
    const us = releases.find((entry: any) => entry?.iso_3166_1 === 'US');
    const releaseDates = Array.isArray(us?.release_dates) ? us.release_dates : [];
    const certification = releaseDates.find((entry: any) => typeof entry?.certification === 'string' && entry.certification)?.certification;
    return ratingFromCertification(certification, { adult: data.adult === true });
  }

  const ratings = Array.isArray(data.content_ratings?.results) ? data.content_ratings.results : [];
  // Do not relabel another country's certification as a verified US rating.
  const us = ratings.find((entry: any) => entry?.iso_3166_1 === 'US');
  return ratingFromCertification(us?.rating, { adult: data.adult === true, tv: true });
}

function formatRuntime(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded}m`;
  return `${Math.floor(rounded / 60)}h ${rounded % 60}m`;
}

export async function fetchTmdbDetails(
  item: MediaItem,
  apiKey = DEFAULT_TMDB_KEY
): Promise<TmdbDetails | null> {
  const numericId = getNumericTmdbId(item);
  if (!apiKey || !Number.isSafeInteger(numericId) || numericId <= 0) return null;
  const endpointType = sourceTypeFromId(item);
  const appended = endpointType === 'movie' ? 'credits,release_dates' : 'credits,content_ratings';

  try {
    const res = await fetchWithTimeout(
      makeTmdbUrl(`/${endpointType}/${numericId}`, apiKey, null, {
        append_to_response: appended,
      })
    );
    if (!res.ok) return null;
    const data: any = await res.json();
    if (!data || typeof data !== 'object' || positiveInteger(data.id) !== numericId) return null;
    const rating = detailsRating(data, endpointType);
    const seasons: TmdbSeason[] | undefined = Array.isArray(data.seasons)
      ? data.seasons
          .filter((season: any) => season && positiveInteger(season.season_number))
          .map((season: any) => ({
            seasonNumber: season.season_number,
            name: typeof season.name === 'string' && season.name
              ? season.name
              : `Season ${season.season_number}`,
            episodeCount: typeof season.episode_count === 'number' && Number.isFinite(season.episode_count)
              ? Math.max(0, Math.floor(season.episode_count))
              : 0,
            posterUrl: imageUrl(season.poster_path),
            backdropUrl: imageUrl(season.backdrop_path, 'w1280'),
            airDate: typeof season.air_date === 'string' && season.air_date ? season.air_date : undefined,
          }))
      : undefined;
    const movieRuntime =
      endpointType === 'movie' &&
      typeof data.runtime === 'number' &&
      Number.isFinite(data.runtime) &&
      data.runtime > 0
        ? formatRuntime(data.runtime)
        : undefined;
    const episodeRuntime =
      endpointType === 'tv' && Array.isArray(data.episode_run_time)
        ? data.episode_run_time.find(
            (runtime: unknown) =>
              typeof runtime === 'number' && Number.isFinite(runtime) && runtime > 0
          )
        : undefined;
    const cast = Array.isArray(data.credits?.cast)
      ? data.credits.cast
          .filter((person: any) => person && positiveInteger(person.id) && typeof person.name === 'string')
          .slice(0, 8)
          .map((person: any) => ({
            id: person.id,
            name: person.name,
            character: typeof person.character === 'string' && person.character ? person.character : 'Cast',
            profileUrl: imageUrl(person.profile_path, 'w185'),
          }))
      : [];
    const genres = Array.isArray(data.genres)
      ? data.genres
          .filter((genre: any) => genre && typeof genre.name === 'string')
          .map((genre: any) => genre.name)
      : [];

    return {
      overview: typeof data.overview === 'string' && data.overview ? data.overview : undefined,
      runtime: movieRuntime || (typeof episodeRuntime === 'number' ? `${formatRuntime(episodeRuntime)} / episode` : undefined),
      voteAverage: typeof data.vote_average === 'number' && Number.isFinite(data.vote_average)
        ? Number(Math.max(0, Math.min(10, data.vote_average)).toFixed(1))
        : undefined,
      voteCount: typeof data.vote_count === 'number' && Number.isFinite(data.vote_count) && data.vote_count >= 0
        ? data.vote_count
        : undefined,
      cast,
      genres,
      seasons,
      numberOfSeasons: endpointType === 'tv'
        ? positiveInteger(data.number_of_seasons) ?? (seasons?.length ? seasons.length : undefined)
        : undefined,
      numberOfEpisodes: endpointType === 'tv' ? positiveInteger(data.number_of_episodes) : undefined,
      rating: rating.rating,
      minAge: rating.minAge,
      ratingVerified: rating.verified,
      isAdult: rating.isAdult,
      posterUrl: imageUrl(data.poster_path),
      backdropUrl: imageUrl(data.backdrop_path, 'w1280'),
      imdbId: typeof data.imdb_id === 'string' && /^tt\d+$/.test(data.imdb_id) ? data.imdb_id : undefined,
    };
  } catch {
    return null;
  }
}

/** Merge verified detail fields into a catalog item without losing list data. */
export function applyTmdbDetails(item: MediaItem, details: TmdbDetails): MediaItem {
  const isTv = sourceTypeFromId(item) === 'tv';
  const incomingRating: RatingState =
    details.ratingVerified === true && details.rating && details.rating !== 'NR'
      ? ratingFromCertification(details.rating, { adult: details.isAdult, tv: isTv })
      : {
          rating: details.rating ?? 'NR',
          minAge: typeof details.minAge === 'number' && Number.isFinite(details.minAge) ? details.minAge : 13,
          isKidsSafe: false,
          verified: false,
          isAdult: isAdultRatingObservation(
            details.rating,
            typeof details.minAge === 'number' && Number.isFinite(details.minAge) ? details.minAge : 13,
            Boolean(details.isAdult),
            false
          ),
        };
  const rating = mergeRatingStates(ratingStateFromItem(item), incomingRating);
  const seasonCount = isTv ? details.numberOfSeasons ?? item.seasons : item.seasons;

  return {
    ...item,
    description: details.overview || item.description,
    genres: details.genres?.length ? details.genres : item.genres,
    score: details.voteAverage ?? item.score,
    duration: isTv && seasonCount
      ? `${seasonCount} Season${seasonCount === 1 ? '' : 's'}`
      : details.runtime || item.duration,
    seasons: seasonCount,
    episodeCount: details.numberOfEpisodes ?? item.episodeCount,
    rating: rating.rating,
    minAge: rating.minAge,
    isAdult: rating.isAdult,
    ratingVerified: rating.verified,
    isKidsSafe: rating.isKidsSafe,
    posterUrl: details.posterUrl || item.posterUrl,
    backdropUrl: details.backdropUrl || item.backdropUrl,
    imdbId: details.imdbId || item.imdbId,
  };
}

/**
 * Rating-check a bounded candidate page with bounded concurrency. Failed or
 * unavailable detail checks leave the conservative unknown rating intact.
 */
export async function enrichTmdbItemsWithDetails(
  items: MediaItem[],
  apiKey = DEFAULT_TMDB_KEY
): Promise<MediaItem[]> {
  const enriched = [...items];
  // Explicit adult flags already require the 18+ tier; verified list items do
  // not need another details request. Everything else needs a certification
  // check before an under-18 profile can see it.
  const candidateIndexes = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.ratingVerified !== true && !item.isAdult)
    .map(({ index }) => index);
  let cursor = 0;
  const worker = async () => {
    while (cursor < candidateIndexes.length) {
      const index = candidateIndexes[cursor];
      cursor += 1;
      try {
        const details = await fetchTmdbDetails(items[index], apiKey);
        if (details) enriched[index] = applyTmdbDetails(items[index], details);
      } catch {
        // A failed detail check leaves the conservative unknown rating intact.
      }
    }
  };
  const workerCount = Math.min(4, candidateIndexes.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return enriched;
}

/** Load real episode metadata and still artwork for one TMDB season. */
export async function fetchTmdbSeason(
  item: MediaItem,
  seasonNumber: number,
  apiKey = DEFAULT_TMDB_KEY
): Promise<TmdbEpisode[] | null> {
  const numericId = getNumericTmdbId(item);
  const season = Number.isFinite(seasonNumber) && seasonNumber >= 1 ? Math.floor(seasonNumber) : 1;
  if (
    !apiKey ||
    !Number.isSafeInteger(numericId) ||
    numericId <= 0 ||
    sourceTypeFromId(item) === 'movie'
  ) {
    return null;
  }

  try {
    const res = await fetchWithTimeout(makeTmdbUrl(`/tv/${numericId}/season/${season}`, apiKey, null));
    if (!res.ok) return null;
    const data: any = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.episodes)) return null;

    return data.episodes
      .filter((episode: any) => episode && positiveInteger(episode.episode_number))
      .map((episode: any) => ({
        number: episode.episode_number,
        title: typeof episode.name === 'string' && episode.name
          ? episode.name
          : `Episode ${episode.episode_number}`,
        synopsis: typeof episode.overview === 'string' && episode.overview
          ? episode.overview
          : 'No episode synopsis is available.',
        duration:
          typeof episode.runtime === 'number' && Number.isFinite(episode.runtime) && episode.runtime > 0
            ? `${Math.round(episode.runtime)}m`
            : undefined,
        airDate: typeof episode.air_date === 'string' && episode.air_date ? episode.air_date : undefined,
        stillUrl: imageUrl(episode.still_path, 'w500'),
      }))
      .sort((a: TmdbEpisode, b: TmdbEpisode) => a.number - b.number);
  } catch {
    return null;
  }
}
