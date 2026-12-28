const ALLOWED_IMAGE_HOSTS = new Set(['image.tmdb.org', 's4.anilist.co']);
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const TMDB_IMAGE_SIZES = new Set(['w185', 'w300', 'w500', 'w780', 'w1280', 'original']);

/**
 * Only render artwork from the metadata providers' HTTPS image hosts.
 * This rejects javascript:, data:, credentials, and lookalike host names.
 */
export function safeMediaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== 'https:' ||
      !ALLOWED_IMAGE_HOSTS.has(url.hostname) ||
      url.username ||
      url.password ||
      (url.port !== '' && url.port !== '443')
    ) {
      return undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

/** Build a TMDB image URL without trusting arbitrary provider path strings. */
export function tmdbImageUrl(path: unknown, size = 'w500'): string | undefined {
  if (
    typeof path !== 'string' ||
    !TMDB_IMAGE_SIZES.has(size) ||
    !/^\/[A-Za-z0-9._/-]+$/.test(path) ||
    path.includes('..')
  ) {
    return undefined;
  }
  return safeMediaUrl(`${TMDB_IMAGE_BASE}/${size}${path}`);
}
