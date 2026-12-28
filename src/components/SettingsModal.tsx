import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Volume2, Baby, ShieldCheck, Palette, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { PersonalityMode, ThemeId, UserAccount, UserSettings } from '../types';
import { dolbyAtmosEngine } from '../utils/dolbyAtmos';
import { hashPassword } from '../utils/storage';
import { isAdultAge } from '../utils/recommendations';

interface SettingsModalProps {
  open: boolean;
  user: UserAccount;
  settings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (next: UserSettings) => void;
  onUpdateAge: (newAge: number) => void;
  onRequestAdultAccess: () => void;
  onClearHistory: () => void;
  onOpenLegal: (tab: 'tos' | 'privacy') => void;
}

const THEMES: Array<{ id: ThemeId; label: string; color: string }> = [
  { id: 'crimson', label: 'Crimson', color: '#e50914' },
  { id: 'violet', label: 'Violet', color: '#8b5cf6' },
  { id: 'cyan', label: 'Cyan', color: '#06b6d4' },
  { id: 'emerald', label: 'Emerald', color: '#10b981' },
  { id: 'amber', label: 'Amber', color: '#f59e0b' },
];

const PERSONALITIES: Array<{ id: PersonalityMode; label: string; desc: string }> = [
  { id: 'cinematic', label: 'Cinematic', desc: 'Rich theater glow & dramatic depth' },
  { id: 'cyber', label: 'Cyberpunk', desc: 'Sharp high-contrast neon energy' },
  { id: 'minimal', label: 'Minimalist', desc: 'Ultra-clean editorial focus' },
  { id: 'cozy', label: 'Cozy', desc: 'Soft warm weekend watch vibe' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  user,
  settings,
  onClose,
  onUpdateSettings,
  onUpdateAge,
  onRequestAdultAccess,
  onClearHistory,
  onOpenLegal,
}) => {
  const [newAge, setNewAge] = useState(String(user.age));
  const [confirmPw, setConfirmPw] = useState('');
  const [ageMsg, setAgeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const adultEligible = isAdultAge(user.age) && !settings.kidsMode;

  useEffect(() => {
    if (open) {
      setNewAge(String(user.age));
      setConfirmPw('');
      setAgeMsg(null);
    }
  }, [open, user.id, user.age]);

  const handleAgeChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setAgeMsg(null);
    const parsed = Number(newAge);
    if (!Number.isInteger(parsed) || parsed < 5 || parsed > 120) {
      setAgeMsg({ type: 'err', text: 'Enter a valid age between 5 and 120.' });
      return;
    }
    const hash = await hashPassword(confirmPw);
    if (hash !== user.passwordHash) {
      setAgeMsg({ type: 'err', text: 'Incorrect password. Declared age changes require your current password.' });
      return;
    }
    onUpdateAge(parsed);
    setConfirmPw('');
    setAgeMsg({
      type: 'ok',
      text: `Age updated to ${parsed}. Catalog filtering updated (${parsed >= 18 ? 'Adult tier; separate 18+ confirmation required' : parsed >= 17 ? 'Teen 17+ tier; verified R titles available' : parsed >= 13 ? 'Teen 13+ tier' : 'Kids Only'}).`,
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0e0f17] p-6 sm:p-8 shadow-2xl"
            initial={{ scale: 0.94, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Settings & Customization</h2>
                <p className="text-xs text-white/55">
                  Personalize AintFlix, Dolby Atmos audio, Kids Mode, and password-confirmed age controls
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Theme & Personality */}
              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Palette className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  Homepage Accent & Personality
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                      className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        settings.theme === t.id
                          ? 'border-white bg-white/15 text-white'
                          : 'border-white/10 bg-white/5 text-white/65 hover:bg-white/10'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {PERSONALITIES.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onUpdateSettings({ ...settings, personality: p.id })}
                      className={`rounded-xl border p-3 text-left transition ${
                        settings.personality === p.id
                          ? 'border-white/40 bg-white/10 text-white'
                          : 'border-white/5 bg-white/[0.02] text-white/65 hover:bg-white/5'
                      }`}
                    >
                      <p className="text-xs font-bold">{p.label}</p>
                      <p className="mt-0.5 text-[11px] text-white/50">{p.desc}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Dolby Atmos Audio Engine */}
              <section className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.04] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Volume2 className="h-4 w-4 text-cyan-300" />
                      Dolby Atmos Spatial Audio Engine
                    </div>
                    <p className="mt-0.5 text-xs text-white/60">
                      Real Web Audio API surround reverb, LFE bass boost, and stereo widening.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => dolbyAtmosEngine.playTestChord(settings.dolbyAtmosEnabled)}
                      className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      Test Sound
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ ...settings, dolbyAtmosEnabled: !settings.dolbyAtmosEnabled })
                      }
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        settings.dolbyAtmosEnabled ? 'bg-cyan-400 text-black' : 'bg-white/10 text-white/60'
                      }`}
                    >
                      {settings.dolbyAtmosEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </section>

              {/* Kids Mode */}
              <section className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Baby className="h-4 w-4 text-amber-300" />
                      Kids Mode (Strict Family Filter)
                    </div>
                    <p className="mt-0.5 text-xs text-white/60">
                      Hides mature and unknown-rated titles. Shows only kids-safe entries with no minimum age.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, kidsMode: !settings.kidsMode })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      settings.kidsMode ? 'bg-amber-400 text-black' : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {settings.kidsMode ? 'ON' : 'OFF'}
                  </button>
                </div>
              </section>

              {/* Explicit Mature Content Unlock */}
              {adultEligible && (
              <section className="rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-red-300" />
                  18+ Movies & Anime
                </div>
                <p className="text-xs leading-relaxed text-white/55">
                  NC-17, TV-MA, and explicit 18+ titles are separate from the regular rows. Verified R-rated
                  titles are available at 17+. Unlocking requires an adult profile, Kids Mode off, and your
                  current profile password in this browser-local demo.
                </p>
                <button
                  type="button"
                  onClick={onRequestAdultAccess}
                  className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2 text-xs font-bold text-red-100 transition hover:bg-red-500/25"
                >
                  {settings.adultMode && isAdultAge(user.age) && !settings.kidsMode
                    ? 'Open 18+ Section'
                    : 'Confirm 18+ Access'}
                </button>
              </section>
              )}

              {/* Declared age & password confirmation */}
              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Lock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  Declared Age & Password Confirmation ({user.age} yrs · {isAdultAge(user.age) ? 'Adult (18+)' : user.age === 17 ? 'Teen (17+)' : user.age >= 13 ? 'Teen (13+)' : 'Kids'})
                </div>
                <p className="text-xs text-white/55">
                  To change the declared age in this browser-local demo, confirm your current password. This is not independent identity verification.
                </p>
                <form onSubmit={handleAgeChange} className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    placeholder="Age"
                    className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-white/30 focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder="Current password"
                    className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus:border-white/30 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-white/90"
                  >
                    Update Age
                  </button>
                </form>
                {ageMsg && (
                  <p
                    className={`flex items-center gap-1.5 text-xs ${
                      ageMsg.type === 'ok' ? 'text-emerald-400' : 'text-red-300'
                    }`}
                  >
                    {ageMsg.type === 'ok' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {ageMsg.text}
                  </p>
                )}
              </section>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
                <div className="flex items-center gap-4 text-white/55">
                  <button onClick={() => onOpenLegal('tos')} className="hover:text-white underline">
                    Terms of Service
                  </button>
                  <button onClick={() => onOpenLegal('privacy')} className="hover:text-white underline">
                    Privacy Policy
                  </button>
                </div>
                <button
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-semibold text-red-300 hover:bg-red-500/20"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Clear Watch History
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
