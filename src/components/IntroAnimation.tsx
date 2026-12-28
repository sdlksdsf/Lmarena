import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { dolbyAtmosEngine } from '../utils/dolbyAtmos';

interface IntroAnimationProps {
  onComplete: () => void;
  dolbyAtmosEnabled: boolean;
}

export const IntroAnimation: React.FC<IntroAnimationProps> = ({ onComplete, dolbyAtmosEnabled }) => {
  const [soundOn, setSoundOn] = useState(false);
  const [stage, setStage] = useState<'ribbon' | 'wordmark' | 'exit'>('ribbon');

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('wordmark'), 900);
    const t2 = window.setTimeout(() => setStage('exit'), 2600);
    const t3 = window.setTimeout(() => onComplete(), 3150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) {
      dolbyAtmosEngine.playTestChord(dolbyAtmosEnabled);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050508]"
        initial={{ opacity: 1 }}
        animate={{ opacity: stage === 'exit' ? 0 : 1 }}
        transition={{ duration: 0.55, ease: 'easeInOut' }}
      >
        {/* Radial cinematic flare */}
        <motion.div
          className="pointer-events-none absolute h-[520px] w-[520px] rounded-full blur-[120px]"
          style={{ background: 'var(--accent)' }}
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{
            scale: stage === 'wordmark' ? 1.35 : 0.7,
            opacity: stage === 'wordmark' ? 0.32 : 0.16,
          }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />

        {/* Animated geometric A emblem */}
        <motion.div
          className="relative flex flex-col items-center"
          initial={{ scale: 0.75, opacity: 0 }}
          animate={{ scale: stage === 'exit' ? 1.18 : 1, opacity: 1 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        >
          <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-36 sm:w-36 drop-shadow-[0_0_32px_var(--accent-glow)]">
            <motion.path
              d="M60 12 L18 108 H38 L60 54 L82 108 H102 L60 12 Z"
              fill="var(--accent)"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
            />
            <motion.path
              d="M42 78 H78 L71 92 H49 Z"
              fill="#ffffff"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.55, duration: 0.5, ease: 'easeOut' }}
            />
          </svg>

          <motion.div
            className="mt-4 flex items-baseline gap-1 font-display text-4xl sm:text-6xl font-extrabold tracking-[0.18em] text-white"
            initial={{ opacity: 0, y: 18, letterSpacing: '0.45em' }}
            animate={{
              opacity: stage === 'ribbon' ? 0 : 1,
              y: stage === 'ribbon' ? 18 : 0,
              letterSpacing: stage === 'ribbon' ? '0.45em' : '0.18em',
            }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          >
            <span>AINT</span>
            <span style={{ color: 'var(--accent)' }}>FLIX</span>
          </motion.div>

          <motion.p
            className="mt-3 text-xs uppercase tracking-[0.36em] text-white/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: stage === 'wordmark' ? 1 : 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
          >
            Cinema · Series · Anime
          </motion.p>
        </motion.div>

        {/* Controls */}
        <div className="absolute bottom-8 flex items-center gap-3">
          <button
            onClick={toggleSound}
            className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/80 backdrop-blur transition hover:bg-white/15"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundOn ? 'Chime Played' : 'Play Intro Chime'}
          </button>
          <button
            onClick={onComplete}
            className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Skip Intro
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
