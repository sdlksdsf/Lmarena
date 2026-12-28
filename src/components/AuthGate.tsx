import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, RefreshCw, Lock, AlertTriangle, Eye, EyeOff, Sparkles } from 'lucide-react';
import type { UserAccount } from '../types';
import {
  findAccountByEmail,
  getRateLimit,
  hashPassword,
  MAX_LOGIN_ATTEMPTS,
  recordFailedAttempt,
  resetRateLimit,
  saveAccount,
  setActiveSession,
} from '../utils/storage';

interface AuthGateProps {
  onAuthenticated: (account: UserAccount) => void;
  onOpenLegal: (tab: 'tos' | 'privacy') => void;
}

function generateCaptcha() {
  const a = Math.floor(Math.random() * 9) + 2;
  const b = Math.floor(Math.random() * 9) + 1;
  const ops = ['+', '×'] as const;
  const op = ops[Math.floor(Math.random() * ops.length)];
  const answer = op === '+' ? a + b : a * b;
  return { prompt: `${a} ${op} ${b} = ?`, answer };
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated, onOpenLegal }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('22');
  const [showPassword, setShowPassword] = useState(false);

  // Security: Honeypot + CAPTCHA + Rate Limiting
  const [honeypot, setHoneypot] = useState('');
  const [captcha, setCaptcha] = useState(generateCaptcha);
  const [captchaInput, setCaptchaInput] = useState('');
  const [rateLimit, setRateLimit] = useState(getRateLimit);
  const [lockSeconds, setLockSeconds] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const tick = () => {
      const state = getRateLimit();
      setRateLimit(state);
      if (state.lockedUntil) {
        setLockSeconds(Math.max(0, Math.ceil((state.lockedUntil - Date.now()) / 1000)));
      } else {
        setLockSeconds(0);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const refreshCaptcha = () => {
    setCaptcha(generateCaptcha());
    setCaptchaInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (honeypot.trim().length > 0) {
      setError('Automated submission blocked by security shield.');
      return;
    }

    if (lockSeconds > 0) {
      setError(`Too many failed attempts. Please wait ${lockSeconds}s before trying again.`);
      return;
    }

    if (parseInt(captchaInput.trim(), 10) !== captcha.answer) {
      setError('Human verification failed. Please solve the math CAPTCHA correctly.');
      refreshCaptcha();
      return;
    }

    if (!email.includes('@') || password.length < 6) {
      setError('Please enter a valid email and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const pwHash = await hashPassword(password);

      if (mode === 'signup') {
        const parsedAge = Math.max(5, Math.min(120, parseInt(age, 10) || 18));
        if (findAccountByEmail(email)) {
          setError('An account with this email already exists. Please sign in.');
          setLoading(false);
          return;
        }
        const account: UserAccount = {
          id: `usr_${Date.now()}`,
          name: name.trim() || email.split('@')[0],
          email: email.trim().toLowerCase(),
          passwordHash: pwHash,
          age: parsedAge,
          createdAt: Date.now(),
        };
        saveAccount(account);
        setActiveSession(account.email);
        resetRateLimit();
        onAuthenticated(account);
      } else {
        const existing = findAccountByEmail(email);
        if (!existing || existing.passwordHash !== pwHash) {
          const next = recordFailedAttempt();
          setRateLimit(next);
          if (next.lockedUntil) {
            setError(`Account temporarily locked for 60s after ${MAX_LOGIN_ATTEMPTS} failed attempts.`);
          } else {
            const left = MAX_LOGIN_ATTEMPTS - next.attempts;
            setError(`Invalid email or password. ${left} attempt${left === 1 ? '' : 's'} remaining.`);
          }
          refreshCaptcha();
          setLoading(false);
          return;
        }
        resetRateLimit();
        setActiveSession(existing.email);
        onAuthenticated(existing);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoEnter = async () => {
    setError(null);
    const demoEmail = 'demo@aintflix.app';
    let account = findAccountByEmail(demoEmail);
    if (!account) {
      account = {
        id: 'usr_demo',
        name: 'Alex Rivera',
        email: demoEmail,
        passwordHash: await hashPassword('aintflix123'),
        age: 24,
        createdAt: Date.now(),
      };
      saveAccount(account);
    }
    resetRateLimit();
    setActiveSession(account.email);
    onAuthenticated(account);
  };

  const attemptsLeft = Math.max(0, MAX_LOGIN_ATTEMPTS - rateLimit.attempts);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07070b] px-4 py-12">
      {/* Ambient backdrop glow */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 h-[520px] w-[760px] -translate-x-1/2 rounded-full opacity-25 blur-[140px]"
        style={{ background: 'var(--accent)' }}
      />

      <motion.div
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#0e0f17]/85 p-7 sm:p-8 shadow-2xl backdrop-blur-2xl"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">
              AINT<span style={{ color: 'var(--accent)' }}>FLIX</span>
            </h1>
            <p className="mt-1 text-xs text-white/55">
              {mode === 'login' ? 'Sign in to continue watching across devices' : 'Create your age-verified streaming profile'}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
            <Shield className="h-3 w-3" />
            Protected
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-white/5 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'login' ? 'bg-white text-black shadow' : 'text-white/65 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'signup' ? 'bg-white text-black shadow' : 'text-white/65 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Honeypot field for bots */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {mode === 'signup' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium text-white/70">Display Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">Age</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white focus:border-white/35 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-white/70">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-white/35 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-white/70">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-white/30 focus:border-white/35 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Human Verification CAPTCHA */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
                <Lock className="h-3 w-3" />
                Human Verification (CAPTCHA)
              </span>
              <button
                type="button"
                onClick={refreshCaptcha}
                className="flex items-center gap-1 text-[11px] text-white/55 hover:text-white"
              >
                <RefreshCw className="h-3 w-3" /> New
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 flex-1 items-center justify-center rounded-lg border border-white/10 bg-gradient-to-r from-white/10 to-white/5 font-display text-base font-bold tracking-widest text-white select-none">
                {captcha.prompt}
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value)}
                placeholder="Ans"
                className="h-10 w-20 rounded-lg border border-white/15 bg-black/40 px-3 text-center text-sm font-semibold text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || lockSeconds > 0}
            className="w-full rounded-xl py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: 'var(--accent)', boxShadow: '0 8px 28px var(--accent-glow)' }}
          >
            {lockSeconds > 0
              ? `Locked — Retry in ${lockSeconds}s`
              : mode === 'login'
              ? 'Sign In to AintFlix'
              : 'Create Verified Account'}
          </button>

          <button
            type="button"
            onClick={handleDemoEnter}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white/85 transition hover:bg-white/10"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            Quick Demo Access (Alex Rivera · Age 24)
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-[11px] text-white/45">
          <span>Attempts left: {attemptsLeft}/{MAX_LOGIN_ATTEMPTS}</span>
          <span>SHA-256 Protected</span>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-white/50">
          By logging in, you are agreeing to the{' '}
          <button
            type="button"
            onClick={() => onOpenLegal('tos')}
            className="underline decoration-white/35 underline-offset-2 hover:text-white"
          >
            Terms of Service
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="underline decoration-white/35 underline-offset-2 hover:text-white"
          >
            Privacy Policy
          </button>
          .
        </p>
      </motion.div>
    </div>
  );
};
