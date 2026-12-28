import type { MaturityRating, MediaItem } from '../types';

export interface RatingState {
  rating: MaturityRating;
  minAge: number;
  isKidsSafe: boolean;
  /** True only when a recognized certification was supplied by the source. */
  verified: boolean;
  /** True for an explicit adult flag or a mature certification/age. */
  isAdult: boolean;
}

export const UNKNOWN_RATING: RatingState = {
  rating: 'NR',
  minAge: 13,
  isKidsSafe: false,
  verified: false,
  isAdult: false,
};

const RATING_MAP: Record<string, RatingState> = {
  G: { rating: 'G', minAge: 0, isKidsSafe: true, verified: true, isAdult: false },
  PG: { rating: 'PG', minAge: 7, isKidsSafe: true, verified: true, isAdult: false },
  'PG-13': { rating: 'PG-13', minAge: 13, isKidsSafe: false, verified: true, isAdult: false },
  R: { rating: 'R', minAge: 18, isKidsSafe: false, verified: true, isAdult: true },
  'NC-17': { rating: 'NC-17', minAge: 18, isKidsSafe: false, verified: true, isAdult: true },
  'TV-Y': { rating: 'TV-Y', minAge: 0, isKidsSafe: true, verified: true, isAdult: false },
  'TV-Y7': { rating: 'TV-Y7', minAge: 7, isKidsSafe: true, verified: true, isAdult: false },
  'TV-Y7-FV': { rating: 'TV-Y7', minAge: 7, isKidsSafe: true, verified: true, isAdult: false },
  'TV-G': { rating: 'TV-G', minAge: 0, isKidsSafe: true, verified: true, isAdult: false },
  'TV-PG': { rating: 'TV-PG', minAge: 13, isKidsSafe: false, verified: true, isAdult: false },
  'TV-14': { rating: 'TV-14', minAge: 14, isKidsSafe: false, verified: true, isAdult: false },
  'TV-MA': { rating: 'TV-MA', minAge: 18, isKidsSafe: false, verified: true, isAdult: true },
};

export function isMatureRating(rating: MaturityRating | undefined): boolean {
  return rating === 'R' || rating === 'NC-17' || rating === 'TV-MA';
}

/** Mature means R, NC-17, TV-MA, or an explicit 18+ metadata flag. */
export function isMatureItem(item: Pick<MediaItem, 'rating' | 'minAge' | 'isAdult'>): boolean {
  const minAge = Number.isFinite(item.minAge) ? item.minAge : 0;
  return Boolean(item.isAdult) || minAge >= 18 || isMatureRating(item.rating);
}

function normalizeCertification(certification: string): string {
  return certification
    .trim()
    .toUpperCase()
    .replace(/^US\s*:\s*/, '')
    .replace(/_/g, '-')
    .replace(/\s+/g, '');
}

function isTvRating(rating: MaturityRating): boolean {
  return rating.startsWith('TV-');
}

/**
 * Build a rating observation from a source certification. TMDB list responses
 * do not contain certifications, so callers must pass null there. In
 * particular, the TMDB `adult` flag is an 18+ signal, not proof of R/TV-MA.
 */
export function ratingFromCertification(
  certification?: string | null,
  { adult = false, tv = false }: { adult?: boolean; tv?: boolean } = {}
): RatingState {
  const normalized = certification ? normalizeCertification(certification) : '';
  const mapped = normalized ? RATING_MAP[normalized] : undefined;
  if (mapped && (!tv || isTvRating(mapped.rating))) {
    return {
      ...mapped,
      minAge: adult ? 18 : mapped.minAge,
      isKidsSafe: adult ? false : mapped.isKidsSafe,
      isAdult: mapped.isAdult || adult,
      verified: true,
    };
  }

  if (adult) return { ...UNKNOWN_RATING, minAge: 18, isAdult: true };
  return { ...UNKNOWN_RATING };
}

export function ratingStateFromItem(item: MediaItem): RatingState {
  const mature = isMatureItem(item);
  const minAge = Number.isFinite(item.minAge) ? Math.max(0, Math.floor(item.minAge)) : UNKNOWN_RATING.minAge;
  return {
    rating: item.rating,
    minAge,
    isKidsSafe: Boolean(item.isKidsSafe) && !mature,
    verified: Boolean(item.ratingVerified && item.rating !== 'NR'),
    isAdult: Boolean(item.isAdult || mature),
  };
}

function hasVerifiedCertification(state: RatingState): boolean {
  return state.verified && state.rating !== 'NR';
}

function isAdultObservation(state: RatingState): boolean {
  return state.isAdult || isMatureRating(state.rating) || state.minAge >= 18;
}

/**
 * Merge two rating observations without treating an adult flag as a
 * certification. A verified label can replace unknown metadata, while an
 * explicit adult observation remains adult even if another source is less
 * restrictive or has no certification.
 */
export function mergeRatingStates(existing: RatingState, incoming: RatingState): RatingState {
  const existingVerified = hasVerifiedCertification(existing);
  const incomingVerified = hasVerifiedCertification(incoming);
  const existingAdult = isAdultObservation(existing);
  const incomingAdult = isAdultObservation(incoming);

  let chosen = existing;
  if (existingVerified !== incomingVerified) {
    chosen = existingVerified ? existing : incoming;
  } else if (existingVerified && incomingVerified) {
    // Prefer the more restrictive verified certification.
    chosen = existing.minAge >= incoming.minAge ? existing : incoming;
  } else if (existingAdult !== incomingAdult) {
    chosen = existingAdult ? existing : incoming;
  } else {
    // With no verified certification, prefer the more restrictive/unknown
    // observation rather than carrying a demo label into real metadata.
    chosen = existing.minAge >= incoming.minAge ? existing : incoming;
  }

  const isAdult = existingAdult || incomingAdult || chosen.isAdult;
  const verified = chosen.verified && chosen.rating !== 'NR';
  const minAge = isAdult
    ? Math.max(18, existing.minAge, incoming.minAge)
    : existingVerified !== incomingVerified || (existingVerified && incomingVerified)
    ? chosen.minAge
    : Math.max(existing.minAge, incoming.minAge);
  const kidsSafe =
    !isAdult &&
    minAge <= 12 &&
    !isMatureRating(chosen.rating) &&
    chosen.isKidsSafe &&
    (verified || (!existingVerified && !incomingVerified && existing.isKidsSafe && incoming.isKidsSafe));

  return {
    rating: chosen.rating,
    minAge,
    isAdult,
    verified,
    isKidsSafe: kidsSafe,
  };
}
