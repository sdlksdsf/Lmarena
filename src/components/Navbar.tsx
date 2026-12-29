import React, { useEffect, useState } from 'react';
import { Search, Settings, LogOut, X, Bell, Home, Film, Tv, Sparkles, Flame, Shield, Download } from 'lucide-react';
import type { UserAccount, UserSettings } from '../types';
import { isAdultAge } from '../utils/recommendations';

export type NavTab = 'home' | 'movies' | 'series' | 'anime' | 'adult' | 'top10' | 'history' | 'download';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  user: UserAccount;
  settings: UserSettings;
  onOpenSettings: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'series', label: 'TV Shows', icon: Tv },
  { id: 'movies', label: 'Movies', icon: Film },
  { id: 'anime', label: 'Anime', icon: Sparkles },
  { id: 'adult', label: '18+', icon: Shield },
  { id: 'top10', label: 'New & Popular', icon: Flame },
  { id: 'history', label: 'History', icon: Bell },
  { id: 'download', label: 'Download', icon: Download },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  user,
  settings,
  onOpenSettings,
  onLogout,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const visibleNavItems = NAV_ITEMS.filter(
    ({ id }) => id !== 'adult' || (isAdultAge(user.age) && !settings.kidsMode)
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
          scrolled
            ? 'bg-[#141414]/95 backdrop-blur-md shadow-lg'
            : 'bg-gradient-to-b from-black/85 via-black/40 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-10">
          <div className="flex items-center gap-7 lg:gap-10">
            <button
              onClick={() => onSelectTab('home')}
              className="font-display text-2xl sm:text-[26px] font-black tracking-tight text-[#e50914] select-none"
            >
              AINTFLIX
            </button>

            <nav className="hidden items-center gap-5 md:flex">
              {visibleNavItems.map(({ id, label }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => onSelectTab(id)}
                    className={`text-[13px] transition ${
                      active ? 'font-bold text-white' : 'font-normal text-[#e5e5e5] hover:text-[#b3b3b3]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Netflix expanding search */}
            <div className="hidden sm:flex items-center">
              {searchOpen || searchQuery ? (
                <div className="flex items-center gap-2 border border-white/75 bg-black/80 px-2.5 py-1">
                  <Search className="h-4 w-4 text-white" />
                  <input
                    autoFocus
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Titles, genres"
                    className="w-40 lg:w-52 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      onSearchChange('');
                      setSearchOpen(false);
                    }}
                    className="text-white/70 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setSearchOpen(true)}
                  className="text-white transition hover:text-white/75"
                  aria-label="Search"
                >
                  <Search className="h-5 w-5" />
                </button>
              )}
            </div>

            {settings.kidsMode && (
              <span className="hidden sm:inline-block text-xs font-bold uppercase tracking-wider text-amber-400">
                Kids
              </span>
            )}

            <button
              onClick={() => onSelectTab('download')}
              className="text-white/75 transition hover:text-white md:hidden"
              title="Download apps"
              aria-label="Download apps"
            >
              <Download className="h-5 w-5" />
            </button>

            <button
              onClick={onOpenSettings}
              className="flex items-center gap-2 text-white hover:opacity-80 transition"
              title="Account & Settings"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded text-xs font-bold text-white"
                style={{ background: 'var(--accent)' }}
              >
                {user.name.slice(0, 1).toUpperCase()}
              </span>
            </button>

            <button
              onClick={onOpenSettings}
              className="text-white/80 hover:text-white transition"
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              onClick={onLogout}
              className="text-white/75 hover:text-[#e50914] transition"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#121212]/95 py-2 backdrop-blur-md md:hidden">
        {visibleNavItems.filter(({ id }) => id !== 'top10' && id !== 'download').map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelectTab(id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
                active ? 'text-white' : 'text-white/50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label === 'New & Popular' ? 'Top 10' : label === 'TV Shows' ? 'Series' : label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
