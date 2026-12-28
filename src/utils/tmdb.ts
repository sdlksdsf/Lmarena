import type { MediaItem, MaturityRating } from '../types';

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
  vote_count?: number;
  adult?: boolean;
  genre_ids?: number[];
  media_type?: 'movie' | 'tv';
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

const SIMULCAST_DAYS: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'> = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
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
    subDub: isAnime ? (r.id % 2 === 0 ? ['SUB', 'DUB'] : ['SUB']) : undefined,
    simulcastDay: isAnime ? SIMULCAST_DAYS[r.id % SIMULCAST_DAYS.length] : undefined,
  };
}

export async function fetchTmdbCatalog(apiKey = DEFAULT_TMDB_KEY): Promise<MediaItem[]> {
  if (!apiKey) return [];
  const endpoints: Array<{ url: string; type: 'movie' | 'tv'; rank?: boolean }> = [
    { url: `${TMDB_BASE}/trending/all/week?api_key=${apiKey}&language=en-US`, type: 'movie', rank: true },
    { url: `${TMDB_BASE}/movie/popular?api_key=${apiKey}&language=en-US&page=1`, type: 'movie' },
    { url: `${TMDB_BASE}/movie/popular?api_key=${apiKey}&language=en-US&page=2`, type: 'movie' },
    { url: `${TMDB_BASE}/movie/top_rated?api_key=${apiKey}&language=en-US&page=1`, type: 'movie' },
    { url: `${TMDB_BASE}/tv/popular?api_key=${apiKey}&language=en-US&page=1`, type: 'tv' },
    { url: `${TMDB_BASE}/tv/popular?api_key=${apiKey}&language=en-US&page=2`, type: 'tv' },
    { url: `${TMDB_BASE}/tv/top_rated?api_key=${apiKey}&language=en-US&page=1`, type: 'tv' },
    {
      url: `${TMDB_BASE}/discover/tv?api_key=${apiKey}&with_genres=16&with_original_language=ja&sort_by=vote_count.desc&page=1`,
      type: 'tv',
    },
    {
      url: `${TMDB_BASE}/discover/tv?api_key=${apiKey}&with_genres=16&with_original_language=ja&sort_by=vote_count.desc&page=2`,
      type: 'tv',
    },
    {
      url: `${TMDB_BASE}/discover/movie?api_key=${apiKey}&with_genres=16&with_original_language=ja&sort_by=vote_count.desc&page=1`,
      type: 'movie',
    },
  ];

  const responses = await Promise.allSettled(
    endpoints.map((ep) => fetch(ep.url).then((res) => (res.ok ? res.json() : null)))
  );

  const seen = new Set<string>();
  const items: MediaItem[] = [];

  responses.forEach((res, idx) => {
    if (res.status !== 'fulfilled' || !res.value?.results) return;
    const ep = endpoints[idx];
    let rank = 1;
    for (const r of res.value.results as TmdbResult[]) {
      const mType = r.media_type === 'tv' ? 'tv' : r.media_type === 'movie' ? 'movie' : ep.type;
      const mapped = mapTmdbItem(r, mType, ep.rank && rank <= 10 ? rank : undefined);
      if (!mapped || seen.has(mapped.id)) continue;
      seen.add(mapped.id);
      items.push(mapped);
      if (ep.rank && rank <= 10) rank++;
    }
  });

  return items;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl?: string;
}

export interface TmdbDetails {
  overview?: string;
  runtime?: string;
  voteAverage?: number;
  voteCount?: number;
  cast: CastMember[];
  trailerKey?: string;
  genres?: string[];
}

export async function fetchTmdbDetails(
  item: { id: string; type: 'movie' | 'series' | 'anime' },
  apiKey = DEFAULT_TMDB_KEY
): Promise<TmdbDetails | null> {
  if (!apiKey || !item.id.startsWith('tmdb_')) return null;
  const numericId = item.id.replace('tmdb_', '');
  const endpointType = item.type === 'movie' ? 'movie' : 'tv';

  try {
    const res = await fetch(
      `${TMDB_BASE}/${endpointType}/${numericId}?api_key=${apiKey}&language=en-US&append_to_response=credits,videos`
    );
    if (!res.ok) return null;
    const data = await res.json();

    const cast: CastMember[] = (data.credits?.cast ?? []).slice(0, 8).map((c: any) => ({
      id: c.id,
      name: c.name,
      character: c.character || 'Cast',
      profileUrl: c.profile_path ? `${IMG_BASE}/w185${c.profile_path}` : undefined,
    }));

    const videos: any[] = data.videos?.results ?? [];
    const trailer =
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
      videos.find((v) => v.site === 'YouTube');

    const runtime = data.runtime
      ? `${Math.floor(data.runtime / 60)}h ${data.runtime % 60}m`
      : data.number_of_seasons
      ? `${data.number_of_seasons} Season${data.number_of_seasons === 1 ? '' : 's'}`
      : undefined;

    return {
      overview: data.overview || undefined,
      runtime,
      voteAverage: typeof data.vote_average === 'number' ? Number(data.vote_average.toFixed(1)) : undefined,
      voteCount: typeof data.vote_count === 'number' ? data.vote_count : undefined,
      cast,
      trailerKey: trailer?.key,
      genres: (data.genres ?? []).map((g: any) => g.name).filter(Boolean),
    };
  } catch {
    return null;
  }
}
