# AintFlix 🎬✨

A modern, high-craft streaming platform inspired by **Netflix** and **Crunchyroll**, built with **React 18**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and the **Web Audio API**.

## Key Features

- **Cinematic Intro Animation** — Custom geometric AintFlix ribbon reveal with optional spatial audio chime and skip control.
- **Smart Recommendation Engine** — Weighted affinity scoring (`src/utils/recommendations.ts`) using watch history recency, completion progress, genre overlap, and watchlist signals.
- **Crunchyroll-Inspired Anime Hub** — Dedicated seasonal simulcast view with weekly day filters (`Mon–Sun`) and `SUB` / `DUB` toggling.
- **Top 10 Most Watched Row** — Iconic outlined gradient ranking cards.
- **Functional Dolby Atmos Engine** — Real Web Audio API spatial audio processor (`src/utils/dolbyAtmos.ts`) with impulse-response reverb, LFE low-shelf bass boost, and stereo panning.
- **Kids Mode & Password-Protected Age Verification** — Strict `G`/`PG` filtering when Kids Mode is active or age < 13. Changing account age in Settings requires current password confirmation.
- **Security & Auth Gate** — Interactive math CAPTCHA, honeypot anti-bot field, SHA-256 password hashing, and brute-force lockout (5 failed attempts → 60s cooldown).
- **Legal Compliance** — Full Terms of Service and Privacy Policy modal linked directly from the Sign-In screen.
- **Full-Depth Customization** — 5 dynamic accent themes (`Crimson`, `Violet`, `Cyan`, `Emerald`, `Amber`) and 4 homepage personality modes.
- **Responsive Mobile UI** — Dedicated mobile bottom navigation bar and touch-friendly carousels.
- **Supabase Ready** — Production PostgreSQL schema with Row-Level Security policies included in `supabase/schema.sql`.
- **Vercel Ready** — Includes `vercel.json` with SPA rewrites and security headers.

## Project Structure

```
src/
├── components/
│   ├── AnimeHub.tsx        # Crunchyroll-inspired simulcast hub
│   ├── AuthGate.tsx        # Login/Signup + CAPTCHA + Rate Limiting
│   ├── DetailModal.tsx     # Animated modal, player, episodes & recommendations
│   ├── HeroBanner.tsx      # Cinematic hero spotlight
│   ├── IntroAnimation.tsx  # Netflix-inspired AintFlix intro
│   ├── LegalModal.tsx      # Terms of Service & Privacy Policy
│   ├── MediaRow.tsx        # Horizontal carousel with match % & progress
│   ├── Navbar.tsx          # Desktop + Mobile bottom navigation
│   ├── PosterArt.tsx       # Bespoke procedural SVG/gradient artwork
│   ├── SettingsModal.tsx   # Theme, Dolby Atmos, Kids Mode & Age Gate
│   └── Top10Row.tsx        # Ranked Top 10 showcase
├── data/catalog.ts         # Curated Movies, Series, Anime & Kids catalog
├── types/index.ts          # Shared TypeScript interfaces
└── utils/
    ├── dolbyAtmos.ts       # Web Audio API spatial audio engine
    ├── player.ts           # BingeAPI movie/episode URL construction
    ├── recommendations.ts  # Smart affinity & age-filter engine
    ├── storage.ts          # Persistence, hashing & lockout state
    └── tmdb.ts             # TMDB catalog, details & season metadata
supabase/schema.sql         # PostgreSQL + RLS cloud database schema
vercel.json                 # Vercel SPA rewrites & security headers
```

## Quick Start

```bash
npm install
npm run dev     # Starts dev server on http://localhost:5173
npm run build   # Type-checks and builds production bundle into dist/
```

Set `VITE_TMDB_API_KEY` to override the metadata key. The BingeAPI embed URL itself does not require an API key.

## Full player

The detail modal uses the BingeAPI iframe player for real catalog titles instead of substituting a YouTube trailer:

- Movies: `https://bingeapi.st/embed/movie/{tmdbId}`
- TV series and anime series: `https://bingeapi.st/embed/tv/{tmdbId}/{season}/{episode}`
- Animated movies keep the movie route, even when they appear in the Anime hub.
- The supplied color, dark theme, and server order are included in every BingeAPI URL.
- A source selector also offers VidLink for titles with a TMDB ID. Its dedicated anime route is used when a MAL ID is available; otherwise anime series use VidLink's TMDB TV route.
- TMDB season details populate the episode selector; local demo entries without a provider ID show an explanatory fallback rather than a broken embed.

See the [BingeAPI documentation](https://bingeapi.com/docs/) and [VidLink documentation](https://vidlink.pro/) for player options. Playback availability and licensing depend on the provider and title; AintFlix does not host video files.

## Security & Legal

- All logins display: *"By logging in, you are agreeing to the Terms of Service and Privacy Policy."*
- `vercel.json` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Permissions-Policy`.
