export type MediaType = 'movie' | 'series' | 'anime';

export type MaturityRating = 'G' | 'PG' | 'PG-13' | 'TV-14' | 'R' | 'TV-MA';

export type ThemeId = 'crimson' | 'violet' | 'cyan' | 'emerald' | 'amber';

export type PersonalityMode = 'cinematic' | 'cyber' | 'minimal' | 'cozy';

export interface Episode {
  number: number;
  title: string;
  duration: string;
  synopsis: string;
}

export interface MediaItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  type: MediaType;
  genres: string[];
  year: number;
  rating: MaturityRating;
  score: number; // 0 - 10
  duration: string;
  seasons?: number;
  episodes?: Episode[];
  top10Rank?: number;
  featured?: boolean;
  isKidsSafe: boolean;
  minAge: number;
  dolbyAtmos: boolean;
  resolution: '4K HDR' | 'Dolby Vision' | 'HD';
  cast: string[];
  // Bespoke art parameters so every poster & backdrop is crisp and never breaks
  palette: [string, string, string];
  motif: 'grid' | 'waves' | 'orbit' | 'shards' | 'aurora' | 'horizon';
  posterUrl?: string;
  backdropUrl?: string;
  // Source identifiers used by metadata and the iframe player. Keep the
  // provider media type separate from the display type (movie/series/anime).
  tmdbId?: number;
  tmdbMediaType?: 'movie' | 'tv';
  imdbId?: string;
  malId?: number;
  // Anime-specific metadata
  simulcastDay?: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  subDub?: ('SUB' | 'DUB')[];
  seasonLabel?: string;
}

export interface WatchHistoryEntry {
  mediaId: string;
  progress: number; // 0 - 100
  lastWatchedAt: number;
  episodeNumber?: number;
  seasonNumber?: number;
}

export interface UserSettings {
  theme: ThemeId;
  personality: PersonalityMode;
  dolbyAtmosEnabled: boolean;
  kidsMode: boolean;
  autoplayPreviews: boolean;
  reduceMotion: boolean;
  preferredAudio: 'English' | 'Japanese' | 'Spanish';
  preferredSubtitles: 'Off' | 'English' | 'Spanish' | 'Japanese';
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  age: number;
  createdAt: number;
}

export interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}
