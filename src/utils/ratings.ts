import type { MaturityRating, MediaItem } from '../types';

export interface RatingState {
  rating: MaturityRating;
  minAge: number;
  isKidsSafe: boolean;
  /** True only when a recognized certification was supplied by the source. */
  verified: boolean;
  /** True for content restricted to the 18+ section. */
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
  // The product's 17+ tier uses verified R ratings. NC-17, TV-MA, and an
  // explicit adult flag remain restricted to the 18+ section.
  R: { rating: 'R', minAge: 17, isKidsSafe: false, verified: true, isAdult: false },
  'NC-17': { rating: 'NC-17', minAge: 18, isKidsSafe: false, verified: true, isAdult: true },
  'TV-Y': { rating: 'TV-Y', minAge: 0, isKidsSafe: true, verified: true, isAdult: false },
  'TV-Y7': { rating: 'TV-Y7', minAge: 7, isKidsSafe: true, verified: true, isAdult: false },
  'TV-Y7-FV': { rating: 'TV-Y7', minAge: 7, isKidsSafe: true, verified: true, isAdult: false },
  'TV-G': { rating: 'TV-G', minAge: 0, isKidsSafe: true, verified: true, isAdult: false },
  'TV-PG': { rating: 'TV-PG', minAge: 13, isKidsSafe: false, verified: true, isAdult: false },
  'TV-14': { rating: 'TV-14', minAge: 14, isKidsSafe: false, verified: true, isAdult: false },
  'TV-MA': { rating: 'TV-MA', minAge: 18, isKidsSafe: false, verified: true, isAdult: true },
};

/** Certifications reserved for the 18+ tier. Verified R is handled separately as 17+. */
export function isMatureRating(rating: MaturityRating | undefined): boolean {
  return rating === 'NC-17' || rating === 'TV-MA';
}

/**
 * Return whether an observation belongs in the 18+ only section. A verified
 * R/17 observation is the explicit exception; missing or conflicting age data
 * remains conservative rather than becoming visible to a younger profile.
 */
export function isAdultRatingObservation(
  rating: MaturityRating | undefined,
  minAge: number,
  adult = false,
  verified = false
): boolean {
  const age = Number.isFinite(minAge) ? minAge : 0;
  if (rating === 'R') {
    // Only a verified, internally consistent R/17 observation is eligible for
    // the 17+ tier. Unverified or conflicting R observations stay restricted.
    return !(adult === false && age === 17 && verified === true);
  }
  return Boolean(adult) || age >= 18 || isMatureRating(rating);
}

/** True only for titles reserved for the 18+ section. */
export function isMatureItem(item: Pick<MediaItem, 'rating' | 'minAge' | 'isAdult' | 'ratingVerified'>): boolean {
  const minAge = Number.isFinite(item.minAge) ? item.minAge : 0;
  return isAdultRatingObservation(item.rating, minAge, Boolean(item.isAdult), item.ratingVerified === true);
}

/** True when an item carries an external provider identity, including legacy compound IDs. */
export function hasExternalMetadata(item: Partial<MediaItem>): boolean {
  const hasIdentifier = (value: unknown) =>
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.trim().length > 0);
  return Boolean(
    item.metadataSource === 'tmdb' ||
      item.metadataSource === 'anilist' ||
      hasIdentifier(item.tmdbId) ||
      hasIdentifier(item.anilistId) ||
      hasIdentifier(item.malId) ||
      hasIdentifier(item.imdbId) ||
      (typeof item.id === 'string' &&
        (/^tmdb_(?:(?:movie|tv|series)_)?\d+$/.test(item.id) || /^anilist_\d+$/.test(item.id)))
  );
}

/**
 * AniList and TMDB list responses do not provide a US certification. Such an
 * item is not safe to expose to an under-18 profile merely because its list
 * query used a non-adult filter. Detail verification can clear this state.
 */
export function isExternalRatingUnverified(item: Partial<MediaItem>): boolean {
  return hasExternalMetadata(item) &&
    !item.isAdult &&
    (item.ratingVerified !== true || !item.rating || item.rating === 'NR');
}

/** A human-readable label that does not turn an unknown rating into a certification. */
export function ratingDisplayLabel(
  item: Pick<MediaItem, 'rating' | 'minAge' | 'isAdult' | 'ratingVerified' | 'metadataSource'>
): string {
  const minAge = Number.isFinite(item.minAge) ? Math.floor(item.minAge) : 0;
  const mature = isMatureItem(item);
  if (mature) {
    const certification = item.rating === 'NR'
      ? 'Caution: rating not verified'
      : item.ratingVerified === true
      ? item.rating
      : `Caution: ${item.rating} unverified`;
    return `${certification} · 18+`;
  }
  if (isExternalRatingUnverified(item) || item.rating === 'NR') {
    return 'Caution: rating not verified';
  }
  if (item.rating === 'R' && item.ratingVerified === true && minAge === 17) return 'R · 17+';
  return item.rating;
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
 * do not contain certifications, so callers must pass null there. An explicit
 * adult flag always promotes the observation to the 18+ section.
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
    verified: item.ratingVerified === true && item.rating !== 'NR',
    isAdult: Boolean(item.isAdult || mature),
  };
}

function hasVerifiedCertification(state: RatingState): boolean {
  return state.verified && state.rating !== 'NR';
}

function isAdultObservation(state: RatingState): boolean {
  return isAdultRatingObservation(state.rating, state.minAge, state.isAdult, state.verified);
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
    chosen.rating !== 'R' &&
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
