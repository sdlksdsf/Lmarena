import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface IntroAnimationProps {
  onComplete: () => void;
  dolbyAtmosEnabled: boolean;
}

export const IntroAnimation: React.FC<IntroAnimationProps> = ({ onComplete }) => {
  const [stage, setStage] = useState<'ribbon' | 'wordmark' | 'exit'>('ribbon');

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('wordmark'), 800);
    const t2 = window.setTimeout(() => setStage('exit'), 2300);
    const t3 = window.setTimeout(() => onComplete(), 2800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#141414]"
        initial={{ opacity: 1 }}
        animate={{ opacity: stage === 'exit' ? 0 : 1 }}
        transition={{ duration: 0.5, ease: 'easeInOut' }}
      >
        <motion.div
          className="pointer-events-none absolute h-[480px] w-[480px] rounded-full blur-[120px]"
          style={{ background: '#e50914' }}
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{
            scale: stage === 'wordmark' ? 1.25 : 0.7,
            opacity: stage === 'wordmark' ? 0.28 : 0.14,
          }}
          transition={{ duration: 1.0, ease: 'easeOut' }}
        />

        <motion.div
          className="relative flex flex-col items-center"
          initial={{ scale: 0.78, opacity: 0 }}
          animate={{ scale: stage === 'exit' ? 1.15 : 1, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-36 sm:w-36 drop-shadow-[0_0_28px_rgba(229,9,20,0.5)]">
            <motion.path
              d="M60 12 L18 108 H38 L60 54 L82 108 H102 L60 12 Z"
              fill="#e50914"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
            <motion.path
              d="M42 78 H78 L71 92 H49 Z"
              fill="#ffffff"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.45, ease: 'easeOut' }}
            />
          </svg>

          <motion.div
            className="mt-4 flex items-baseline gap-1 font-display text-4xl sm:text-6xl font-extrabold tracking-[0.18em] text-white"
            initial={{ opacity: 0, y: 16 }}
            animate={{
              opacity: stage === 'ribbon' ? 0 : 1,
              y: stage === 'ribbon' ? 16 : 0,
            }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          >
            <span>AINT</span>
            <span className="text-[#e50914]">FLIX</span>
          </motion.div>
        </motion.div>

        <div className="absolute bottom-8">
          <button
            onClick={onComplete}
            className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Skip Intro
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
