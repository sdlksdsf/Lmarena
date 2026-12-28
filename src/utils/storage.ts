import type { RateLimitState, UserAccount, UserSettings, WatchHistoryEntry } from '../types';

const KEYS = {
  accounts: 'aintflix_accounts_v1',
  session: 'aintflix_session_v1',
  rateLimit: 'aintflix_ratelimit_v1',
  settings: 'aintflix_settings_v1',
  history: 'aintflix_history_v1',
  watchlist: 'aintflix_watchlist_v1',
};

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_MS = 60 * 1000; // 60 seconds

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'crimson',
  personality: 'cinematic',
  dolbyAtmosEnabled: true,
  kidsMode: false,
  adultMode: false,
  autoplayPreviews: true,
  reduceMotion: false,
  preferredAudio: 'English',
  preferredSubtitles: 'English',
};

/** Lightweight client-side password hash (SHA-256 via Web Crypto with deterministic fallback). */
export async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`aintflix::salt::${password}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < password.length; i++) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getAccounts(): UserAccount[] {
  return readJson<UserAccount[]>(KEYS.accounts, []);
}

export function saveAccount(account: UserAccount): void {
  const accounts = getAccounts().filter((a) => a.email.toLowerCase() !== account.email.toLowerCase());
  accounts.push(account);
  writeJson(KEYS.accounts, accounts);
}

export function findAccountByEmail(email: string): UserAccount | undefined {
  return getAccounts().find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
}

export function getActiveSession(): UserAccount | null {
  const email = readJson<string | null>(KEYS.session, null);
  if (!email) return null;
  return findAccountByEmail(email) ?? null;
}

export function setActiveSession(email: string | null): void {
  writeJson(KEYS.session, email);
}

export function getRateLimit(): RateLimitState {
  const state = readJson<RateLimitState>(KEYS.rateLimit, { attempts: 0, lockedUntil: null });
  if (state.lockedUntil && Date.now() >= state.lockedUntil) {
    const reset: RateLimitState = { attempts: 0, lockedUntil: null };
    writeJson(KEYS.rateLimit, reset);
    return reset;
  }
  return state;
}

export function recordFailedAttempt(): RateLimitState {
  const current = getRateLimit();
  const attempts = current.attempts + 1;
  const lockedUntil = attempts >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : null;
  const next: RateLimitState = { attempts, lockedUntil };
  writeJson(KEYS.rateLimit, next);
  return next;
}

export function resetRateLimit(): void {
  writeJson<RateLimitState>(KEYS.rateLimit, { attempts: 0, lockedUntil: null });
}

export function getSettings(userId?: string): UserSettings {
  const key = userId ? `${KEYS.settings}_${userId}` : KEYS.settings;
  const stored = readJson<Partial<UserSettings>>(key, {});
  // Adult unlock is deliberately session-only. A reload/sign-in must confirm
  // the profile password again instead of trusting a persisted boolean.
  return { ...DEFAULT_SETTINGS, ...stored, adultMode: false };
}

export function saveSettings(settings: UserSettings, userId?: string): void {
  const key = userId ? `${KEYS.settings}_${userId}` : KEYS.settings;
  writeJson(key, { ...settings, adultMode: false });
}

export function getWatchHistory(userId?: string): WatchHistoryEntry[] {
  const key = userId ? `${KEYS.history}_${userId}` : KEYS.history;
  return readJson<WatchHistoryEntry[]>(key, []);
}

export function saveWatchHistory(entries: WatchHistoryEntry[], userId?: string): void {
  const key = userId ? `${KEYS.history}_${userId}` : KEYS.history;
  writeJson(key, entries.slice(0, 50));
}

export function getWatchlist(userId?: string): string[] {
  const key = userId ? `${KEYS.watchlist}_${userId}` : KEYS.watchlist;
  return readJson<string[]>(key, []);
}

export function saveWatchlist(ids: string[], userId?: string): void {
  const key = userId ? `${KEYS.watchlist}_${userId}` : KEYS.watchlist;
  writeJson(key, Array.from(new Set(ids)));
}
