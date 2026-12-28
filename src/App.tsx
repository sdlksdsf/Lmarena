import React, { useEffect, useMemo, useState } from 'react';
import { History, Sparkles, Search } from 'lucide-react';
import { ALL_GENRES, CATALOG } from './data/catalog';
import { fetchTmdbCatalog } from './utils/tmdb';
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
import { filterByAgeAndMode, getRecommendedItems } from './utils/recommendations';
import { IntroAnimation } from './components/IntroAnimation';
import { AuthGate } from './components/AuthGate';
import { Navbar, type NavTab } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { Top10Row } from './components/Top10Row';
import { MediaRow } from './components/MediaRow';
import { PosterArt } from './components/PosterArt';
import { AnimeHub } from './components/AnimeHub';
import { DetailModal } from './components/DetailModal';
import { SettingsModal } from './components/SettingsModal';
import { LegalModal } from './components/LegalModal';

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

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItemState] = useState<MediaItem | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const setSelectedItem = (item: MediaItem | null) => {
    setSelectedItemState(item);
    setAutoPlay(false);
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<'tos' | 'privacy'>('tos');
  const [liveCatalog, setLiveCatalog] = useState<MediaItem[]>(CATALOG);

  useEffect(() => {
    let active = true;
    fetchTmdbCatalog()
      .then((items) => {
        if (active && items.length > 0) {
          setLiveCatalog(items);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Apply theme accent to document root
  useEffect(() => {
    if (settings.theme === 'crimson') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', settings.theme);
    }
  }, [settings.theme]);

  const handleAuthenticated = (account: UserAccount) => {
    setUser(account);
    setSettings(getSettings(account.id));
    setHistory(getWatchHistory(account.id));
    setWatchlist(getWatchlist(account.id));
  };

  const handleLogout = () => {
    setActiveSession(null);
    setUser(null);
    setActiveTab('home');
    setSelectedItem(null);
  };

  const handleUpdateSettings = (next: UserSettings) => {
    setSettings(next);
    if (user) saveSettings(next, user.id);
  };

  const handleUpdateAge = (newAge: number) => {
    if (!user) return;
    const updated: UserAccount = { ...user, age: newAge };
    saveAccount(updated);
    setUser(updated);
  };

  const handleWatch = (item: MediaItem, episodeNumber?: number, seasonNumber?: number) => {
    if (!user) return;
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

  // Age & Kids Mode filtered catalog
  const safeCatalog = useMemo(() => {
    if (!user) return [];
    return filterByAgeAndMode(liveCatalog, user.age, settings.kidsMode);
  }, [user, settings.kidsMode, liveCatalog]);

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

  const heroItem = safeCatalog.find((i) => i.featured) ?? safeCatalog[0] ?? CATALOG[0];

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

  const movies = filteredCatalog.filter((i) => i.type === 'movie');
  const series = filteredCatalog.filter((i) => i.type === 'series');
  const anime = safeCatalog.filter((i) => i.type === 'anime');
  const watchlistItems = safeCatalog.filter((i) => watchlist.includes(i.id));

  return (
    <div className="min-h-screen bg-[#141414] pb-20 md:pb-12 text-white">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        user={user}
        settings={settings}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      {activeTab === 'anime' ? (
        <AnimeHub animeItems={anime} onSelect={setSelectedItem} />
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
              onPlay={(item) => {
                setSelectedItemState(item);
                setAutoPlay(true);
                handleWatch(item);
              }}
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
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, series, anime..."
                className="w-full rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-xs text-white placeholder:text-white/40 focus:outline-none"
              />
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-2">
              {['All', ...ALL_GENRES].map((g) => (
                <button
                  key={g}
                  onClick={() => setSelectedGenre(g)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedGenre === g
                      ? 'bg-white text-black shadow'
                      : 'border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {g}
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
              items={recommendations.map((r) => r.item)}
              matchScores={matchScores}
              onSelect={setSelectedItem}
            />
          )}

          {(activeTab === 'home' || activeTab === 'movies') &&
            (activeTab === 'movies' ? (
              <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-10">
                <h2 className="mb-4 text-xl sm:text-2xl font-bold text-white">
                  All Movies ({movies.length})
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {movies.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="group overflow-hidden rounded bg-[#181818] text-left transition hover:scale-105 hover:ring-1 hover:ring-white/40"
                    >
                      <PosterArt item={item} variant="poster" showTitle className="aspect-[2/3] w-full" />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <MediaRow title="Featured Movies" items={movies} onSelect={setSelectedItem} />
            ))}

          {(activeTab === 'home' || activeTab === 'series') &&
            (activeTab === 'series' ? (
              <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-10">
                <h2 className="mb-4 text-xl sm:text-2xl font-bold text-white">
                  All TV Shows ({series.length})
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {series.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="group overflow-hidden rounded bg-[#181818] text-left transition hover:scale-105 hover:ring-1 hover:ring-white/40"
                    >
                      <PosterArt item={item} variant="poster" showTitle className="aspect-[2/3] w-full" />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <MediaRow title="Binge-Worthy Series" items={series} onSelect={setSelectedItem} />
            ))}

          {activeTab === 'home' && (
            <MediaRow
              title="Trending Anime"
              subtitle="Simulcasts & Sub/Dub favorites"
              items={anime}
              onSelect={setSelectedItem}
            />
          )}

          {watchlistItems.length > 0 && activeTab === 'home' && (
            <MediaRow title="My Watchlist" items={watchlistItems} onSelect={setSelectedItem} />
          )}
        </main>
      )}

      {/* Footer */}
      <footer className="mt-10 border-t border-white/5 px-4 py-8 text-center text-xs text-white/40 sm:px-8">
        <p className="font-display text-sm font-bold text-white/75">
          AINT<span style={{ color: 'var(--accent)' }}>FLIX</span>
        </p>
        <p className="mt-1">
          Age Tier: {user.age >= 18 ? 'Adult (18+)' : user.age >= 13 ? 'Teen (13+)' : 'Kids'} · Dolby Atmos:{' '}
          {settings.dolbyAtmosEnabled ? 'Enabled' : 'Off'}
        </p>
        <div className="mt-3 flex items-center justify-center gap-4">
          <button onClick={() => openLegal('tos')} className="hover:text-white underline">
            Terms of Service
          </button>
          <button onClick={() => openLegal('privacy')} className="hover:text-white underline">
            Privacy Policy
          </button>
          <button onClick={() => setSettingsOpen(true)} className="hover:text-white underline">
            Settings
          </button>
        </div>
      </footer>

      <DetailModal
        item={selectedItem}
        catalog={safeCatalog}
        inWatchlist={selectedItem ? watchlist.includes(selectedItem.id) : false}
        dolbyAtmosEnabled={settings.dolbyAtmosEnabled}
        autoPlay={autoPlay}
        onClose={() => setSelectedItem(null)}
        onSelect={setSelectedItem}
        onWatch={handleWatch}
        onToggleWatchlist={handleToggleWatchlist}
      />

      <SettingsModal
        open={settingsOpen}
        user={user}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onUpdateAge={handleUpdateAge}
        onClearHistory={handleClearHistory}
        onOpenLegal={openLegal}
      />

      <LegalModal open={legalOpen} initialTab={legalTab} onClose={() => setLegalOpen(false)} />
    </div>
  );
}
