import type { MediaItem, MaturityRating } from '../types';

/**
 * TMDB API client using the user-provided API key.
 * Note: 18b99b7ed74f1f6407089a3471cd6e5a is a TMDB v3 API key format.
 * Fetches real trending movies, TV series, and anime with high-res backdrops & posters.
 */
const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p';

export const DEFAULT_TMDB_KEY =
  (import.meta.env.VITE_TMDB_API_KEY as string | undefined) || '18b99b7ed74f1f6407089a3471cd6e5a';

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
  adult?: boolean;
  genre_ids?: number[];
  media_type?: 'movie' | 'tv';
  origin_country?: string[];
  original_language?: string;
}

const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  27: 'Horror',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  53: 'Thriller',
  10759: 'Action',
  10765: 'Sci-Fi',
};

const PALETTES: Array<[string, string, string]> = [
  ['#e50914', '#1f1f1f', '#141414'],
  ['#b91c1c', '#27272a', '#141414'],
  ['#0ea5e9', '#18181b', '#141414'],
  ['#8b5cf6', '#18181b', '#141414'],
];

function mapTmdbItem(r: TmdbResult, fallbackType: 'movie' | 'tv', rank?: number): MediaItem | null {
  const title = r.title || r.name;
  if (!title || !r.backdrop_path) return null;

  const isAnime = (r.genre_ids?.includes(16) && r.original_language === 'ja') || false;
  const mediaType = isAnime ? 'anime' : fallbackType === 'tv' ? 'series' : 'movie';
  const genres = (r.genre_ids || [])
    .map((id) => GENRE_MAP[id])
    .filter(Boolean)
    .slice(0, 3);
  if (isAnime && !genres.includes('Anime')) genres.unshift('Anime');
  if (genres.length === 0) genres.push(mediaType === 'movie' ? 'Drama' : 'Series');

  const dateStr = r.release_date || r.first_air_date || '2025-01-01';
  const year = parseInt(dateStr.slice(0, 4), 10) || 2025;
  const isFamily = r.genre_ids?.includes(10751) ?? false;
  const isHorror = r.genre_ids?.includes(27) ?? false;
  const rating: MaturityRating = r.adult || isHorror ? 'TV-MA' : isFamily ? 'PG' : 'TV-14';
  const isKidsSafe = isFamily && !r.adult && !isHorror;

  return {
    id: `tmdb_${r.id}`,
    title,
    tagline: r.overview ? r.overview.split('.')[0] + '.' : 'Now streaming on AintFlix.',
    description: r.overview || 'Stream in ultra-high definition on AintFlix.',
    type: mediaType,
    genres,
    year,
    rating,
    score: Number((r.vote_average ?? 7.8).toFixed(1)),
    duration: mediaType === 'movie' ? '2h 04m' : '1 Season',
    top10Rank: rank,
    featured: rank === 1,
    isKidsSafe,
    minAge: isKidsSafe ? 0 : rating === 'TV-MA' ? 18 : 13,
    dolbyAtmos: true,
    resolution: '4K HDR',
    cast: ['Featured Cast'],
    palette: PALETTES[r.id % PALETTES.length],
    motif: 'grid',
    posterUrl: r.poster_path ? `${IMG_BASE}/w500${r.poster_path}` : undefined,
    backdropUrl: `${IMG_BASE}/w1280${r.backdrop_path}`,
    subDub: isAnime ? ['SUB', 'DUB'] : undefined,
    simulcastDay: isAnime ? 'Sat' : undefined,
  };
}

export async function fetchTmdbCatalog(apiKey = DEFAULT_TMDB_KEY): Promise<MediaItem[]> {
  if (!apiKey) return [];
  const urls = [
    `${TMDB_BASE}/trending/all/week?api_key=${apiKey}&language=en-US`,
    `${TMDB_BASE}/movie/popular?api_key=${apiKey}&language=en-US&page=1`,
    `${TMDB_BASE}/tv/popular?api_key=${apiKey}&language=en-US&page=1`,
    `${TMDB_BASE}/discover/tv?api_key=${apiKey}&with_genres=16&with_original_language=ja&sort_by=popularity.desc`,
  ];

  const responses = await Promise.allSettled(
    urls.map((u) => fetch(u).then((res) => (res.ok ? res.json() : null)))
  );

  const seen = new Set<string>();
  const items: MediaItem[] = [];

  const [trendingRes, moviesRes, tvRes, animeRes] = responses;

  const pushResults = (res: PromiseSettledResult<any>, fallbackType: 'movie' | 'tv', assignRank = false) => {
    if (res.status !== 'fulfilled' || !res.value?.results) return;
    let rank = 1;
    for (const r of res.value.results as TmdbResult[]) {
      const mType = r.media_type === 'tv' ? 'tv' : r.media_type === 'movie' ? 'movie' : fallbackType;
      const mapped = mapTmdbItem(r, mType, assignRank && rank <= 10 ? rank : undefined);
      if (!mapped || seen.has(mapped.id)) continue;
      seen.add(mapped.id);
      items.push(mapped);
      if (assignRank && rank <= 10) rank++;
    }
  };

  pushResults(trendingRes, 'movie', true);
  pushResults(moviesRes, 'movie', false);
  pushResults(tvRes, 'tv', false);
  pushResults(animeRes, 'tv', false);

  return items;
}
