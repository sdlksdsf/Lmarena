import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, FileText, X } from 'lucide-react';

interface LegalModalProps {
  open: boolean;
  initialTab?: 'tos' | 'privacy';
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ open, initialTab = 'tos', onClose }) => {
  const [tab, setTab] = useState<'tos' | 'privacy'>(initialTab);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0e0f17] shadow-2xl"
            initial={{ scale: 0.94, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display text-lg font-bold">Legal & Compliance</h2>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                aria-label="Close legal modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-2 border-b border-white/10 px-6 py-3">
              <button
                onClick={() => setTab('tos')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === 'tos' ? 'bg-white text-black' : 'bg-white/5 text-white/70 hover:bg-white/10'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Terms of Service
              </button>
              <button
                onClick={() => setTab('privacy')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === 'privacy' ? 'bg-white text-black' : 'bg-white/5 text-white/70 hover:bg-white/10'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Privacy Policy
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5 text-sm leading-relaxed text-white/75 space-y-4">
              {tab === 'tos' ? (
                <>
                  <p className="text-xs uppercase tracking-wider text-white/45">Effective Date: December 28, 2026</p>
                  <section>
                    <h3 className="font-semibold text-white">1. Acceptance of Terms</h3>
                    <p>
                      By creating an account or logging into AintFlix, you confirm that you have read, understood, and
                      agree to be bound by these Terms of Service and our Privacy Policy.
                    </p>
                  </section>
                  <section>
                    <h3 className="font-semibold text-white">2. Age Verification & Content Filtering</h3>
                    <p>
                      Users are asked to provide an accurate age during registration. Verified R-rated content is
                      available to 17+ profiles; NC-17, TV-MA, and explicitly marked 18+ content is hidden unless
                      the profile is 18+ and the separate password/age confirmation succeeds. Unknown external
                      certifications are not shown to under-18 profiles, and playback remains disabled while a
                      certification is unresolved. Profiles with Kids Mode enabled display only family-safe catalog
                      items. Changing your account age requires password confirmation. This browser-local gate is not
                      independent identity verification; production enforcement requires a trusted backend.
                    </p>
                  </section>
                  <section>
                    <h3 className="font-semibold text-white">3. Account Security & Anti-Abuse</h3>
                    <p>
                      This demo includes a honeypot field, a local human-check delay, and temporary lockout after
                      5 consecutive failed sign-in attempts. The human-check is not a third-party CAPTCHA or a
                      security boundary; production anti-abuse controls require a trusted server.
                    </p>
                  </section>
                  <section>
                    <h3 className="font-semibold text-white">4. Intellectual Property</h3>
                    <p>
                      All UI designs, branding, recommendation algorithms, and original metadata on AintFlix are
                      protected by applicable intellectual property laws. Demo catalog entries are fictional; live
                      posters, banners, and episode artwork come from the metadata providers and remain subject to
                      their terms.
                    </p>
                  </section>
                </>
              ) : (
                <>
                  <p className="text-xs uppercase tracking-wider text-white/45">Last Updated: December 28, 2026</p>
                  <section>
                    <h3 className="font-semibold text-white">1. Data We Collect</h3>
                    <p>
                      AintFlix stores only essential profile data: display name, email address, hashed password, declared
                      age bracket, watch history, watchlist, and playback/theme preferences (such as Dolby Atmos and
                      Kids Mode).
                    </p>
                  </section>
                  <section>
                    <h3 className="font-semibold text-white">2. Local & Cloud Storage</h3>
                    <p>
                      This demo currently stores profile and preference data in your browser&apos;s localStorage.
                      Local storage is not a secure server-side database or a trusted identity boundary. This UI does
                      not connect to Supabase or verify account ownership remotely.
                    </p>
                  </section>
                  <section>
                    <h3 className="font-semibold text-white">3. Your Privacy Rights (GDPR / CCPA)</h3>
                    <p>
                      You may clear your watch history, update your preferences, or delete your account data at any time
                      from Settings or by clearing site storage. We do not sell personal data to third parties.
                    </p>
                  </section>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
