import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AlertTriangle, History, Loader2, Search, Sparkles } from 'lucide-react';
import { ALL_GENRES, CATALOG } from './data/catalog';
import { enrichTmdbItemsWithDetails, fetchTmdbCatalogPage } from './utils/tmdb';
import { fetchAniListCatalogPage } from './utils/anilist';
import { fetchCatalogBatch } from './utils/catalogLoader';
import { isExternalRatingUnverified, isMatureItem, mergeCatalogItems } from './utils/catalog';
import type { MediaItem, UserAccount, UserSettings, WatchHistoryEntry } from './types';
import {
  DEFAULT_SETTINGS,
  getActiveSession,
  getSettings,
  getWatchHistory,
  getWatchlist,
  saveAccount,
  saveSettings,
  saveWatchHistory,
  saveWatchlist,
  setActiveSession,
} from './utils/storage';
import {
  canPlayWithUnverifiedRating,
  filterByAgeAndMode,
  getRecommendedItems,
  isAdultAge,
} from './utils/recommendations';
import { IntroAnimation } from './components/IntroAnimation';
import { AuthGate } from './components/AuthGate';
import { Navbar, type NavTab } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { Top10Row } from './components/Top10Row';
import { MediaRow } from './components/MediaRow';
import { PaginatedGrid } from './components/PaginatedGrid';
import { AutoLoadSentinel } from './components/AutoLoadSentinel';
import { PosterArt } from './components/PosterArt';
import { AnimeHub } from './components/AnimeHub';
import { AdultHub } from './components/AdultHub';
import { DownloadHub } from './components/DownloadHub';
import { AdultGateModal } from './components/AdultGateModal';
import { DetailModal } from './components/DetailModal';
import { SettingsModal } from './components/SettingsModal';
import { LegalModal } from './components/LegalModal';

// Load a bounded five-page batch immediately, then continue automatically as
// the viewport approaches the end of the catalog. This avoids a sparse first page.
const INITIAL_CATALOG_PAGES = 5;

function tabFromLocation(): NavTab {
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash;
  return path === '/download' || hash === '#download' || hash === '#/download' ? 'download' : 'home';
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [user, setUser] = useState<UserAccount | null>(() => getActiveSession());
  const [settings, setSettings] = useState<UserSettings>(() => {
    const u = getActiveSession();
    return u ? getSettings(u.id) : DEFAULT_SETTINGS;
  });
  const [history, setHistory] = useState<WatchHistoryEntry[]>(() => {
    const u = getActiveSession();
    return u ? getWatchHistory(u.id) : [];
  });
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    const u = getActiveSession();
    return u ? getWatchlist(u.id) : [];
  });

  const [requestedTab, setActiveTab] = useState<NavTab>(() => tabFromLocation());
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedItem, setSelectedItemState] = useState<MediaItem | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<'tos' | 'privacy'>('tos');
  const [adultGateOpen, setAdultGateOpen] = useState(false);
  const [ageNotice, setAgeNotice] = useState<string | null>(null);

  // CATALOG is only an offline/demo fallback. Real metadata pages replace it
  // as soon as either metadata service returns a successful response.
  const [liveCatalog, setLiveCatalog] = useState<MediaItem[]>(CATALOG);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogHasMore, setCatalogHasMore] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogAutoLoadPaused, setCatalogAutoLoadPaused] = useState(false);
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(true);
  const catalogRequestRef = useRef(0);
  const catalogLoadingRef = useRef(true);
  const catalogHasMoreRef = useRef(false);
  const catalogAutoLoadPausedRef = useRef(false);
  const lastCatalogQueryRef = useRef<string | null>(null);
  const [adultMetadataItems, setAdultMetadataItems] = useState<MediaItem[]>([]);
  const [adultMetadataPage, setAdultMetadataPage] = useState(1);
  const [adultMetadataTotalPages, setAdultMetadataTotalPages] = useState(1);
  const [adultMetadataLoading, setAdultMetadataLoading] = useState(false);
  const [adultMetadataError, setAdultMetadataError] = useState<string | null>(null);
  const adultRequestRef = useRef(0);

  const loadCatalogPage = useCallback(
    async (page: number, append: boolean, query: string, pageCount = 1) => {
      const requestId = ++catalogRequestRef.current;
      catalogLoadingRef.current = true;
      catalogAutoLoadPausedRef.current = false;
      setCatalogLoading(true);
      setCatalogError(null);
      setCatalogAutoLoadPaused(false);
      if (!append) {
        catalogHasMoreRef.current = false;
        setCatalogHasMore(false);
      }

      try {
        const result = await fetchCatalogBatch(
          page,
          query,
          pageCount,
          () => requestId !== catalogRequestRef.current,
          { verifyRatings: true }
        );
        if (result.cancelled || requestId !== catalogRequestRef.current) return;

        const {
          items: incoming,
          succeeded,
          partial,
          failed,
          hasMore: nextHasMore,
        } = result;
        const pauseAutoLoad = !succeeded || failed;
        catalogAutoLoadPausedRef.current = pauseAutoLoad;
        catalogHasMoreRef.current = nextHasMore;
        setCatalogAutoLoadPaused(pauseAutoLoad);
        setCatalogHasMore(nextHasMore);
        if (succeeded) {
          setLiveCatalog((current) => mergeCatalogItems(append ? current : [], incoming));
          setUsingDemoCatalog(false);
          setCatalogPage(result.page);
        } else if (!append) {
          if (query) {
            setLiveCatalog([]);
            setUsingDemoCatalog(false);
          } else {
            setLiveCatalog((current) => (current.length > 0 ? current : CATALOG));
            setUsingDemoCatalog(true);
          }
          setCatalogPage(1);
        }

        if (!succeeded) {
          setCatalogError(
            query
              ? 'Metadata search is unavailable right now. Try again or clear your search.'
              : append
              ? 'Could not load the next metadata page. Your loaded titles are still shown.'
              : 'Metadata services are unavailable. The offline demo catalog is still shown.'
          );
        } else if (failed || partial) {
          setCatalogError('Some metadata pages or sources could not be loaded. The available titles are shown.');
        }
      } catch {
        if (requestId !== catalogRequestRef.current) return;
        if (!append) {
          if (query) {
            setLiveCatalog([]);
            setUsingDemoCatalog(false);
          } else {
            setLiveCatalog((current) => (current.length > 0 ? current : CATALOG));
            setUsingDemoCatalog(true);
          }
          setCatalogPage(1);
        }
        catalogAutoLoadPausedRef.current = true;
        setCatalogAutoLoadPaused(true);
        setCatalogError(
          query
            ? 'Metadata search is unavailable right now. Try again or clear your search.'
            : append
            ? 'Could not load the next metadata page. Your loaded titles are still shown.'
            : 'Metadata services are unavailable. The offline demo catalog is still shown.'
        );
      } finally {
        if (requestId === catalogRequestRef.current) {
          catalogLoadingRef.current = false;
          setCatalogLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 350);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    const syncTabWithLocation = () => setActiveTab(tabFromLocation());
    window.addEventListener('popstate', syncTabWithLocation);
    window.addEventListener('hashchange', syncTabWithLocation);
    return () => {
      window.removeEventListener('popstate', syncTabWithLocation);
      window.removeEventListener('hashchange', syncTabWithLocation);
    };
  }, []);

  useEffect(() => {
    // React StrictMode replays mount effects in development. Keep the first
    // request alive instead of issuing the same metadata page twice.
    if (lastCatalogQueryRef.current === debouncedQuery) return;
    lastCatalogQueryRef.current = debouncedQuery;
    void loadCatalogPage(1, false, debouncedQuery, INITIAL_CATALOG_PAGES);
  }, [debouncedQuery, loadCatalogPage]);

  const loadMore = useCallback(() => {
    if (
      catalogLoadingRef.current ||
      catalogAutoLoadPausedRef.current ||
      !catalogHasMoreRef.current
    ) {
      return;
    }
    void loadCatalogPage(catalogPage + 1, true, debouncedQuery);
  }, [catalogPage, debouncedQuery, loadCatalogPage]);

  const loadAdultMetadataPage = useCallback(async (page: number, append: boolean) => {
    const requestId = ++adultRequestRef.current;
    setAdultMetadataLoading(true);
    setAdultMetadataError(null);
    const [movieResult, tvResult, animeResult] = await Promise.allSettled([
      fetchTmdbCatalogPage({ page, kind: 'movie', adultOnly: true }),
      fetchTmdbCatalogPage({ page, kind: 'tv', adultOnly: true }),
      fetchAniListCatalogPage({ page, adultOnly: true }),
    ]);
    if (requestId !== adultRequestRef.current) return;

    const candidates = [
      ...(movieResult.status === 'fulfilled' ? movieResult.value.items : []),
      ...(tvResult.status === 'fulfilled' ? tvResult.value.items : []),
    ];
    let enriched: MediaItem[] = [];
    if (candidates.length > 0) {
      try {
        enriched = await enrichTmdbItemsWithDetails(candidates);
      } catch {
        if (requestId === adultRequestRef.current) {
          setAdultMetadataError('Some TMDB ratings could not be verified; those candidates were skipped.');
        }
      }
    }
    if (requestId !== adultRequestRef.current) return;

    // Keep any verified non-18+ result returned by a provider in the regular
    // catalog instead of discarding it; only actual 18+ restrictions belong in
    // adultMetadataItems. Verified R/17 titles remain in the 17+ tier.
    const regularVerified = enriched.filter(
      (item) =>
        item.ratingVerified === true &&
        !isMatureItem(item) &&
        !isExternalRatingUnverified(item)
    );
    if (regularVerified.length > 0) {
      setLiveCatalog((current) => {
        const demoOnly = current.every(
          (item) => !item.metadataSource || item.metadataSource === 'local'
        );
        return demoOnly ? regularVerified : mergeCatalogItems(current, regularVerified);
      });
    }

    // Discover/tv has no certification parameters. TV candidates therefore
    // survive only after detail verification or an explicit 18+ list flag;
    // unknown, non-adult list results are not promoted into this section.
    const incoming = [
      ...enriched.filter(isMatureItem),
      ...(animeResult.status === 'fulfilled'
        ? animeResult.value.items.filter(isMatureItem)
        : []),
    ];
    const succeeded =
      movieResult.status === 'fulfilled' ||
      tvResult.status === 'fulfilled' ||
      animeResult.status === 'fulfilled';
    // Rating checks are intentionally bounded: each adult page can require
    // several detail requests, unlike the lightweight general catalog.
    const nextTotalPages = Math.min(
      5,
      Math.max(
        1,
        movieResult.status === 'fulfilled' ? movieResult.value.totalPages : 1,
        tvResult.status === 'fulfilled' ? tvResult.value.totalPages : 1,
        animeResult.status === 'fulfilled' ? animeResult.value.totalPages : 1
      )
    );

    if (succeeded) {
      setAdultMetadataItems((current) =>
        append ? mergeCatalogItems(current, incoming) : mergeCatalogItems([], incoming)
      );
      setAdultMetadataPage(page);
      setAdultMetadataTotalPages((current) =>
        append ? Math.max(current, nextTotalPages) : Math.max(1, nextTotalPages)
      );
      if (movieResult.status === 'rejected' || tvResult.status === 'rejected' || animeResult.status === 'rejected') {
        setAdultMetadataError('Some adult metadata sources are unavailable; titles with verified certifications or explicit 18+ flags are shown.');
      }
    } else {
      if (!append) setAdultMetadataItems([]);
      setAdultMetadataError('Adult metadata is unavailable right now. Try loading it again.');
    }
    setAdultMetadataLoading(false);
  }, []);

  // Apply theme accent to document root
  useEffect(() => {
    if (settings.theme === 'crimson') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', settings.theme);
    }
  }, [settings.theme]);

  const adultEligible = Boolean(user && isAdultAge(user.age) && !settings.kidsMode);
  const adultUnlocked = Boolean(adultEligible && settings.adultMode);
  const activeTab: NavTab = requestedTab === 'adult' && !adultEligible ? 'home' : requestedTab;

  // Hide the entire 18+ experience for underage profiles and Kids Mode, including
  // a tab or dialog left open by an earlier settings change.
  useEffect(() => {
    if (adultEligible) return;
    adultRequestRef.current += 1;
    setAdultMetadataLoading(false);
    setAdultMetadataItems([]);
    setAdultGateOpen(false);
    setAgeNotice(null);
    if (requestedTab === 'adult') {
      setActiveTab('home');
      setSelectedItemState(null);
      setAutoPlay(false);
    }
  }, [requestedTab, adultEligible]);

  const handleAuthenticated = (account: UserAccount) => {
    setUser(account);
    const stored = getSettings(account.id);
    const normalized = {
      ...stored,
      adultMode: Boolean(stored.adultMode && isAdultAge(account.age) && !stored.kidsMode),
    };
    setSettings(normalized);
    if (normalized.adultMode !== stored.adultMode) saveSettings(normalized, account.id);
    setHistory(getWatchHistory(account.id));
    setWatchlist(getWatchlist(account.id));
  };

  const handleLogout = () => {
    adultRequestRef.current += 1;
    setAdultMetadataLoading(false);
    setAdultMetadataItems([]);
    setActiveSession(null);
    setUser(null);
    setActiveTab('home');
    setSelectedItemState(null);
    setAutoPlay(false);
    setAdultGateOpen(false);
    setSettingsOpen(false);
    setAgeNotice(null);
  };

  const handleUpdateSettings = (next: UserSettings) => {
    const normalized: UserSettings = {
      ...next,
      adultMode: Boolean(next.adultMode && user && isAdultAge(user.age) && !next.kidsMode),
    };
    setSettings(normalized);
    if (user) saveSettings(normalized, user.id);
  };

  const handleUpdateAge = (newAge: number) => {
    if (!user) return;
    const updated: UserAccount = { ...user, age: newAge };
    saveAccount(updated);
    setUser(updated);
    const nextSettings: UserSettings = {
      ...settings,
      adultMode: Boolean(settings.adultMode && isAdultAge(newAge) && !settings.kidsMode),
    };
    setSettings(nextSettings);
    saveSettings(nextSettings, user.id);
  };

  const selectItem = (item: MediaItem | null, play = false) => {
    if (!item) {
      setSelectedItemState(null);
      setAutoPlay(false);
      setAgeNotice(null);
      return;
    }
    if (!user) return;
    const allowed = filterByAgeAndMode([item], user.age, settings.kidsMode, adultUnlocked).length > 0;
    if (!allowed) {
      setSelectedItemState(null);
      setAutoPlay(false);
      if (isMatureItem(item) && adultEligible) {
        setAdultGateOpen(true);
      } else {
        // Do not reveal the adult title, rating, or gate to an ineligible profile.
        setAgeNotice('This title is not available for your current age tier.');
      }
      return;
    }
    setAgeNotice(null);
    setSelectedItemState(item);
    setAutoPlay(play);
  };
  const setSelectedItem = (item: MediaItem | null) => selectItem(item, false);

  const requestAdultAccess = () => {
    if (!user || !adultEligible) return;
    if (adultUnlocked) {
      setAdultGateOpen(false);
      setSettingsOpen(false);
      setSelectedItemState(null);
      setActiveTab('adult');
      if (adultMetadataItems.length === 0 && !adultMetadataLoading) void loadAdultMetadataPage(1, false);
      return;
    }
    setSelectedItemState(null);
    setAutoPlay(false);
    setAdultGateOpen(true);
  };

  const handleAdultUnlock = () => {
    if (!user || !adultEligible) return;
    handleUpdateSettings({ ...settings, adultMode: true });
    setAdultGateOpen(false);
    setSettingsOpen(false);
    setActiveTab('adult');
    void loadAdultMetadataPage(1, false);
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === 'adult' && !adultEligible) return;
    setAgeNotice(null);
    setShowIntro(false);
    setActiveTab(tab);

    const usesHashRouting = window.location.protocol === 'file:' || Capacitor.isNativePlatform();
    const isDownloadLocation =
      window.location.pathname.replace(/\/+$/, '') === '/download' ||
      window.location.hash === '#download' ||
      window.location.hash === '#/download';
    if (tab === 'download') {
      if (usesHashRouting) window.location.hash = 'download';
      else window.history.pushState({}, '', '/download');
    } else if (isDownloadLocation) {
      if (usesHashRouting) window.location.hash = '';
      else window.history.pushState({}, '', '/');
    }

    if (tab === 'adult' && adultUnlocked && adultMetadataItems.length === 0 && !adultMetadataLoading) {
      void loadAdultMetadataPage(1, false);
    }
  };

  const loadAdultMore = useCallback(() => {
    if (adultMetadataLoading) return;
    if (adultMetadataError) {
      void loadAdultMetadataPage(1, false);
      return;
    }
    if (adultMetadataPage < adultMetadataTotalPages) {
      void loadAdultMetadataPage(adultMetadataPage + 1, true);
    }
  }, [adultMetadataLoading, adultMetadataError, adultMetadataPage, adultMetadataTotalPages, loadAdultMetadataPage]);

  const handleItemUpdated = (updated: MediaItem) => {
    setLiveCatalog((current) => mergeCatalogItems(current, [updated]));
    setSelectedItemState((current) => (current?.id === updated.id ? updated : current));
  };

  // If an age/settings change locks the currently open title, close its player
  // and require the adult confirmation again.
  useEffect(() => {
    if (!selectedItem || !user) return;
    const allowed = filterByAgeAndMode([selectedItem], user.age, settings.kidsMode, adultUnlocked).length > 0;
    if (!allowed) {
      setSelectedItemState(null);
      setAutoPlay(false);
      if (isMatureItem(selectedItem) && adultEligible) {
        setAdultGateOpen(true);
      } else {
        setAgeNotice('This title is not available for your current age tier.');
      }
    }
  }, [selectedItem, user, settings.kidsMode, adultUnlocked, adultEligible]);

  const handleWatch = (item: MediaItem, episodeNumber?: number, seasonNumber?: number) => {
    if (!user) return;
    const allowed = filterByAgeAndMode([item], user.age, settings.kidsMode, adultUnlocked).length > 0;
    const unverifiedPlaybackAllowed = canPlayWithUnverifiedRating(user.age, settings.kidsMode);
    // The age filter keeps unknown external ratings away from under-18 and
    // Kids Mode profiles. Adults may record playback with the caution label.
    if (!allowed || (isExternalRatingUnverified(item) && !unverifiedPlaybackAllowed)) return;
    const existing = history.filter((h) => h.mediaId !== item.id);
    const prev = history.find((h) => h.mediaId === item.id);
    const nextProgress = Math.min(98, (prev?.progress ?? 18) + 22);
    const nextHistory: WatchHistoryEntry[] = [
      {
        mediaId: item.id,
        progress: nextProgress,
        lastWatchedAt: Date.now(),
        episodeNumber,
        seasonNumber,
      },
      ...existing,
    ];
    setHistory(nextHistory);
    saveWatchHistory(nextHistory, user.id);
  };

  const handleToggleWatchlist = (id: string) => {
    if (!user) return;
    const next = watchlist.includes(id) ? watchlist.filter((x) => x !== id) : [...watchlist, id];
    setWatchlist(next);
    saveWatchlist(next, user.id);
  };

  const handleClearHistory = () => {
    if (!user) return;
    setHistory([]);
    saveWatchHistory([], user.id);
  };

  const openLegal = (tab: 'tos' | 'privacy') => {
    setLegalTab(tab);
    setLegalOpen(true);
  };

  // Use one merged representation for both views. Otherwise a detailed mature
  // title could remain in regular rows as an older, less-specific list entry.
  const combinedCatalog = useMemo(
    () => mergeCatalogItems(liveCatalog, adultMetadataItems),
    [liveCatalog, adultMetadataItems]
  );

  // Regular rows never include mature titles, even after an adult unlock.
  const providerSafeCatalog = useMemo(() => {
    if (!user) return [];
    return filterByAgeAndMode(combinedCatalog, user.age, settings.kidsMode, false).filter(
      (item) => !isMatureItem(item)
    );
  }, [user, settings.kidsMode, combinedCatalog]);

  const safeCatalog = useMemo(() => {
    if (providerSafeCatalog.length > 0 || debouncedQuery) return providerSafeCatalog;
    // A healthy but entirely unverified provider page must not make the
    // offline demo disappear for a younger profile. Keep demo IDs local; they
    // are never merged into or submitted as provider IDs.
    if (!user) return [];
    return filterByAgeAndMode(CATALOG, user.age, settings.kidsMode, false).filter(
      (item) => !isMatureItem(item)
    );
  }, [providerSafeCatalog, debouncedQuery, user, settings.kidsMode]);

  const adultCatalog = useMemo(() => {
    if (!user || !adultEligible || !adultUnlocked) return [];
    return filterByAgeAndMode(combinedCatalog, user.age, false, true).filter(isMatureItem);
  }, [user, adultEligible, adultUnlocked, combinedCatalog]);

  const accessibleCatalog = useMemo(
    () => [...safeCatalog, ...adultCatalog],
    [safeCatalog, adultCatalog]
  );

  // Search & Genre filtered catalog
  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return safeCatalog.filter((item) => {
      const genreOk = selectedGenre === 'All' || item.genres.includes(selectedGenre);
      const queryOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.genres.some((g) => g.toLowerCase().includes(q));
      return genreOk && queryOk;
    });
  }, [safeCatalog, selectedGenre, searchQuery]);

  const genreOptions = useMemo(
    () =>
      Array.from(
        new Set(['All', ...ALL_GENRES, ...safeCatalog.flatMap((item) => item.genres)])
      ),
    [safeCatalog]
  );

  // Smart recommendations
  const recommendations = useMemo(
    () => getRecommendedItems(safeCatalog, history, watchlist, 10),
    [safeCatalog, history, watchlist]
  );

  const matchScores = useMemo(() => {
    const map: Record<string, number> = {};
    recommendations.forEach(({ item, matchScore }) => {
      map[item.id] = matchScore;
    });
    return map;
  }, [recommendations]);

  const progressMap = useMemo(() => {
    const map: Record<string, number> = {};
    history.forEach((h) => {
      map[h.mediaId] = h.progress;
    });
    return map;
  }, [history]);

  const continueWatchingItems = useMemo(() => {
    const map = new Map(safeCatalog.map((i) => [i.id, i]));
    return history.map((h) => map.get(h.mediaId)).filter((x): x is MediaItem => Boolean(x));
  }, [safeCatalog, history]);

  const heroItem = safeCatalog.find((item) => item.featured) ?? safeCatalog[0] ?? null;

  if (activeTab === 'download') {
    return <DownloadHub onBack={() => handleSelectTab('home')} />;
  }

  if (showIntro) {
    return (
      <IntroAnimation
        onComplete={() => setShowIntro(false)}
        dolbyAtmosEnabled={settings.dolbyAtmosEnabled}
      />
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate onAuthenticated={handleAuthenticated} onOpenLegal={openLegal} />
        <LegalModal open={legalOpen} initialTab={legalTab} onClose={() => setLegalOpen(false)} />
      </>
    );
  }

  const movies = filteredCatalog.filter((item) => item.type === 'movie');
  const series = filteredCatalog.filter((item) => item.type === 'series');
  const anime = filteredCatalog.filter((item) => item.type === 'anime');
  const watchlistItems = safeCatalog.filter((item) => watchlist.includes(item.id));

  return (
    <div className="min-h-screen bg-[#141414] pb-20 md:pb-12 text-white">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        user={user}
        settings={settings}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      {(usingDemoCatalog || (providerSafeCatalog.length === 0 && !debouncedQuery)) && (
        <div className="mx-auto mt-16 max-w-[1600px] px-4 pt-2 text-xs text-white/45 sm:px-10">
          Offline demo titles may be shown until verified provider metadata is available. Demo IDs are never sent as provider IDs.
        </div>
      )}

      {catalogError && (
        <div className="mx-auto mt-16 flex max-w-[1600px] items-center gap-2 px-4 pt-2 text-xs text-amber-200 sm:px-10">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{catalogError}</span>
        </div>
      )}

      {ageNotice && (
        <div
          role="status"
          className="mx-auto mt-16 flex max-w-[1600px] items-center justify-between gap-3 px-4 pt-2 text-xs text-amber-100 sm:px-10"
        >
          <span>{ageNotice}</span>
          <button type="button" onClick={() => setAgeNotice(null)} className="shrink-0 underline">
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'anime' ? (
        <AnimeHub animeItems={anime} onSelect={setSelectedItem} />
      ) : activeTab === 'adult' ? (
        <AdultHub
          items={adultCatalog}
          unlocked={adultUnlocked}
          loading={adultMetadataLoading}
          hasMore={adultMetadataPage < adultMetadataTotalPages}
          error={adultMetadataError}
          onUnlock={requestAdultAccess}
          onSelect={setSelectedItem}
          onLoadMore={loadAdultMore}
        />
      ) : activeTab === 'history' ? (
        <main className="mx-auto max-w-[1440px] px-4 pt-24 pb-12 sm:px-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <History className="h-6 w-6" style={{ color: 'var(--accent)' }} />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold">Watch History</h1>
                <p className="text-xs text-white/55">
                  Your history powers AintFlix&apos;s smart recommendation engine
                </p>
              </div>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
              >
                Clear All
              </button>
            )}
          </div>
          {continueWatchingItems.length > 0 ? (
            <MediaRow
              title="Recently Watched"
              items={continueWatchingItems}
              progressMap={progressMap}
              onSelect={setSelectedItem}
            />
          ) : (
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-14 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-white/30" />
              <p className="mt-3 text-sm text-white/60">
                No watch history yet. Play any movie, series, or anime to start building smart recommendations!
              </p>
            </div>
          )}
        </main>
      ) : (
        <main>
          {activeTab === 'home' && !searchQuery && heroItem && (
            <HeroBanner
              item={heroItem}
              inWatchlist={watchlist.includes(heroItem.id)}
              dolbyAtmosEnabled={settings.dolbyAtmosEnabled}
              onPlay={(item) => selectItem(item, true)}
              onInfo={setSelectedItem}
              onToggleWatchlist={handleToggleWatchlist}
            />
          )}

          {/* Genre Filter Pills */}
          <div
            className={`mx-auto max-w-[1440px] px-4 sm:px-8 ${
              activeTab === 'home' && !searchQuery ? '-mt-6 relative z-20' : 'pt-24'
            }`}
          >
            {/* Mobile search */}
            <div className="relative mb-4 sm:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search movies, series, anime..."
                className="w-full rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-xs text-white placeholder:text-white/40 focus:outline-none"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-2">
              {genreOptions.map((genre) => (
                <button
                  type="button"
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedGenre === genre
                      ? 'bg-white text-black shadow'
                      : 'border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {(activeTab === 'home' || activeTab === 'top10') && (
            <Top10Row items={filteredCatalog} onSelect={setSelectedItem} />
          )}

          {continueWatchingItems.length > 0 && activeTab === 'home' && (
            <MediaRow
              title="Continue Watching"
              subtitle="Pick up right where you left off"
              items={continueWatchingItems}
              progressMap={progressMap}
              onSelect={setSelectedItem}
            />
          )}

          {activeTab === 'home' && (
            <MediaRow
              title="Smart Picks For You"
              subtitle="Weighted by your watch history, watchlist & preferred genres"
              items={recommendations.map((result) => result.item)}
              matchScores={matchScores}
              onSelect={setSelectedItem}
            />
          )}

          {(activeTab === 'home' || activeTab === 'movies') &&
            (activeTab === 'movies' ? (
              <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-10">
                <h2 className="mb-4 text-xl sm:text-2xl font-bold text-white">
                  All Movies ({movies.length} loaded)
                </h2>
                <PaginatedGrid
                  items={movies}
                  pageSize={60}
                  renderItem={(item) => (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="group overflow-hidden rounded bg-[#181818] text-left transition hover:scale-105 hover:ring-1 hover:ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <PosterArt item={item} variant="poster" showTitle className="aspect-[2/3] w-full" />
                    </button>
                  )}
                />
              </section>
            ) : (
              <MediaRow title="Featured Movies" items={movies} onSelect={setSelectedItem} />
            ))}

          {(activeTab === 'home' || activeTab === 'series') &&
            (activeTab === 'series' ? (
              <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-10">
                <h2 className="mb-4 text-xl sm:text-2xl font-bold text-white">
                  All TV Shows ({series.length} loaded)
                </h2>
                <PaginatedGrid
                  items={series}
                  pageSize={60}
                  renderItem={(item) => (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="group overflow-hidden rounded bg-[#181818] text-left transition hover:scale-105 hover:ring-1 hover:ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <PosterArt item={item} variant="poster" showTitle className="aspect-[2/3] w-full" />
                    </button>
                  )}
                />
              </section>
            ) : (
              <MediaRow title="Binge-Worthy Series" items={series} onSelect={setSelectedItem} />
            ))}

          {activeTab === 'home' && (
            <MediaRow
              title="Trending Anime"
              subtitle="Popular anime and animated films from AniList and TMDB"
              items={anime}
              onSelect={setSelectedItem}
            />
          )}

          {watchlistItems.length > 0 && activeTab === 'home' && (
            <MediaRow title="My Watchlist" items={watchlistItems} onSelect={setSelectedItem} />
          )}

          {filteredCatalog.length === 0 && !catalogLoading && (
            <div className="mx-auto mt-24 max-w-xl px-6 text-center">
              <h2 className="text-xl font-bold text-white">No titles match this view</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/50">
                Try another search or genre. More metadata loads automatically as you scroll.
              </p>
            </div>
          )}
        </main>
      )}

      {activeTab !== 'history' && activeTab !== 'adult' &&
        (catalogLoading || (catalogError && catalogAutoLoadPaused) || catalogHasMore) && (
          <div className="mx-auto max-w-[1600px] px-4 py-8 text-center sm:px-10">
            <AutoLoadSentinel
              enabled={catalogHasMore && !catalogAutoLoadPaused}
              loading={catalogLoading}
              onLoadMore={loadMore}
              className="h-px w-full"
              rootMargin="800px 0px"
            />
            {catalogLoading ? (
              <p className="flex items-center justify-center gap-2 text-[11px] text-white/45">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading more titles automatically…
              </p>
            ) : catalogError && catalogAutoLoadPaused ? (
              <button
                type="button"
                onClick={() => {
                  catalogAutoLoadPausedRef.current = false;
                  setCatalogAutoLoadPaused(false);
                  setCatalogError(null);
                  if (catalogHasMore) {
                    void loadCatalogPage(catalogPage + 1, true, debouncedQuery);
                  } else {
                    void loadCatalogPage(1, false, debouncedQuery, INITIAL_CATALOG_PAGES);
                  }
                }}
                className="rounded-xl border border-white/20 bg-white/5 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
              >
                Retry loading
              </button>
            ) : (
              <p className="text-[11px] text-white/35">
                {safeCatalog.length.toLocaleString()} age-eligible titles loaded · More titles load automatically as you scroll.
              </p>
            )}
          </div>
        )}

      {/* Footer */}
      <footer className="mt-10 border-t border-white/5 px-4 py-8 text-center text-xs text-white/40 sm:px-8">
        <p className="font-display text-sm font-bold text-white/75">
          AINT<span style={{ color: 'var(--accent)' }}>FLIX</span>
        </p>
        <p className="mt-1">
          Age Tier: {isAdultAge(user.age) ? 'Adult (18+)' : user.age === 17 ? 'Teen (17+)' : user.age >= 13 ? 'Teen (13+)' : 'Kids'}
          {adultEligible ? ` · 18+: ${adultUnlocked ? 'Unlocked' : 'Locked'}` : ''} · Dolby Atmos:{' '}
          {settings.dolbyAtmosEnabled ? 'Enabled' : 'Off'}
        </p>
        <div className="mt-3 flex items-center justify-center gap-4">
          <button type="button" onClick={() => openLegal('tos')} className="hover:text-white underline">
            Terms of Service
          </button>
          <button type="button" onClick={() => openLegal('privacy')} className="hover:text-white underline">
            Privacy Policy
          </button>
          <button type="button" onClick={() => setSettingsOpen(true)} className="hover:text-white underline">
            Settings
          </button>
        </div>
      </footer>

      <DetailModal
        item={selectedItem}
        catalog={selectedItem && isMatureItem(selectedItem) ? accessibleCatalog : safeCatalog}
        inWatchlist={selectedItem ? watchlist.includes(selectedItem.id) : false}
        dolbyAtmosEnabled={settings.dolbyAtmosEnabled}
        autoPlay={autoPlay}
        adultUnlocked={adultUnlocked}
        userAge={user.age}
        kidsMode={settings.kidsMode}
        onClose={() => setSelectedItem(null)}
        onSelect={setSelectedItem}
        onWatch={handleWatch}
        onToggleWatchlist={handleToggleWatchlist}
        onItemUpdated={handleItemUpdated}
      />

      <SettingsModal
        open={settingsOpen}
        user={user}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onUpdateAge={handleUpdateAge}
        onRequestAdultAccess={requestAdultAccess}
        onClearHistory={handleClearHistory}
        onOpenLegal={openLegal}
      />

      <AdultGateModal
        open={adultGateOpen && adultEligible}
        user={user}
        kidsMode={settings.kidsMode}
        onClose={() => setAdultGateOpen(false)}
        onUnlock={handleAdultUnlock}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <LegalModal open={legalOpen} initialTab={legalTab} onClose={() => setLegalOpen(false)} />
    </div>
  );
}
