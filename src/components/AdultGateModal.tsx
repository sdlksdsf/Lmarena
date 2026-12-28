import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Lock, ShieldAlert, X } from 'lucide-react';
import type { UserAccount } from '../types';
import { hashPassword } from '../utils/storage';
import { isAdultAge } from '../utils/recommendations';

interface AdultGateModalProps {
  open: boolean;
  user: UserAccount;
  kidsMode: boolean;
  onClose: () => void;
  onUnlock: () => void;
  onOpenSettings: () => void;
}

export const AdultGateModal: React.FC<AdultGateModalProps> = ({
  open,
  user,
  kidsMode,
  onClose,
  onUnlock,
  onOpenSettings,
}) => {
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const blocked = !isAdultAge(user.age) || kidsMode;

  useEffect(() => {
    if (open) {
      setPassword('');
      setConfirmed(false);
      setError(null);
      setLoading(false);
    }
  }, [open, user.id, blocked]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (blocked) {
      setError('Adult access requires an adult profile and Kids Mode turned off.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm that you are 18 or older.');
      return;
    }
    if (!password) {
      setError('Enter your AintFlix profile password.');
      return;
    }
    setLoading(true);
    try {
      const hash = await hashPassword(password);
      if (hash !== user.passwordHash) {
        setError('Incorrect profile password. Adult access was not unlocked.');
        return;
      }
      onUnlock();
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  if (blocked) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="adult-gate-title"
            className="relative w-full max-w-md rounded-3xl border border-red-500/25 bg-[#11131d] p-6 shadow-2xl sm:p-8"
            initial={{ scale: 0.96, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close adult access dialog"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-white/55 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-300">
              {blocked ? <ShieldAlert className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
            </div>
            <h2 id="adult-gate-title" className="font-display text-2xl font-black text-white">
              18+ Adult Access
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              This section contains movies and anime marked NC-17, TV-MA, or 18+ by metadata. Verified R-rated titles are available at 17+ instead.
            </p>

            {blocked ? (
              <div className="mt-6 rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-sm leading-relaxed text-amber-100">
                Your profile is currently {!isAdultAge(user.age) ? 'under 18 or has an invalid declared age' : 'in Kids Mode'}. Update your
                age with your current password and turn off Kids Mode before unlocking this section.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <label className="flex cursor-pointer items-start gap-3 text-sm text-white/80">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-red-500"
                  />
                  <span>I confirm that I am 18 years or older.</span>
                </label>
                <div>
                  <label htmlFor="adult-password" className="mb-1.5 block text-xs font-semibold text-white/65">
                    AintFlix profile password
                  </label>
                  <input
                    id="adult-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-red-400/60 focus:outline-none"
                    placeholder="Current password"
                  />
                </div>
                {error && (
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-red-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-red-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-400 disabled:opacity-50"
                >
                  {loading ? 'Checking password…' : 'Confirm & Unlock 18+'}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="mt-4 w-full rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-white"
            >
              Open Age & Kids Mode Settings
            </button>
            <p className="mt-4 text-[11px] leading-relaxed text-white/40">
              This session-only profile-password gate is not third-party identity verification; reload requires confirmation again.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
