# AintFlix 🎬✨

A React 18 + TypeScript streaming interface inspired by Netflix and Crunchyroll, with TMDB/AniList metadata, iframe sources, smart recommendations, and profile-based content filters.

## What is implemented

- **On-demand paginated catalog** — TMDB movie/TV pages and AniList anime pages are fetched one page at a time. **Load More Titles** requests the next page; search also requests new metadata pages instead of pretending to have a hardcoded million-title catalog.
- **Real metadata and artwork** — TMDB posters/backdrops, cast, ratings, season summaries, episode names, air dates, runtimes, and episode stills are used when supplied. AniList supplies anime artwork, episode counts, AniList/MAL IDs, and explicit `isAdult` flags.
- **Accurate unknowns** — TMDB list responses commonly omit certifications, so those titles start as `NR` rather than receiving an invented rating. Opening details loads the real US certification when available. AniList `isAdult` is retained as an explicit 18+ flag, not converted into a fabricated `R`/`TV-MA` certification. Missing dates, runtimes, episode counts, schedules, track lists, and artwork are left unknown instead of fabricated.
- **Season and episode browser** — TMDB season counts and episode metadata are loaded on demand. Season 0 specials are not offered because the documented embed routes use one-based seasons/episodes. Real episode stills appear when TMDB provides them.
- **Anime hub** — AniList and TMDB anime/animated-film metadata, exact-title MAL/AniList mapping where possible, and next-airing information when AniList supplies it. SUB/DUB and weekly schedule filters never invent availability.
- **Iframe playback only** — BingeAPI remains the default source, VidLink is an optional source, and VidHawk is an experimental optional anime source for entries with a real AniList or MAL ID. There is no custom direct-media/Netflix-style player and no trailer fallback.
- **Dedicated 18+ section** — R, NC-17, TV-MA, and explicit 18+ movies and anime are excluded from regular rows. The adult section requires an adult profile, Kids Mode off, an age confirmation, and the current profile password.
- **Existing app features** — recommendations, watch history/watchlist, themes, Dolby Atmos Web Audio processing, responsive navigation, and local demo fallback.

## Important limits

- A metadata page or embed-route documentation is not a guarantee that a playable stream exists. Provider availability, licensing, SUB/DUB tracks, and episode coverage depend on the third-party provider and title. VidHawk remains an experimental route option; route construction is not playback verification.
- The supplied BingeAPI value is an embed URL, not a separate API key. The TMDB key is configured separately.
- **The current account, age, password hash, settings, and adult unlock are browser-local.** The password gate improves the UI flow but is not a security boundary or independent age verification. Adult unlock is session-only and is requested again after reload/sign-in. Strict production enforcement requires a trusted server/backend with verified account and age state.
- The small `CATALOG` in `src/data/catalog.ts` is an offline/demo fallback only. Its fictional/local IDs are never sent as valid provider IDs. Real metadata responses replace it.

## Player routes

The detail modal uses iframe embeds rather than substituting a YouTube trailer:

- BingeAPI movies: `https://bingeapi.st/embed/movie/{tmdbId}`
- BingeAPI TV/anime TV: `https://bingeapi.st/embed/tv/{tmdbId}/{season}/{episode}`
- VidLink movies/TV: `https://vidlink.pro/movie/{tmdbId}` and `https://vidlink.pro/tv/{tmdbId}/{season}/{episode}`
- VidLink anime with a MAL ID: `https://vidlink.pro/anime/{malId}/{episode}/{sub|dub}`
- VidHawk anime with an AniList or MAL ID: `https://vidhawk.buzz/embed/ani/{anilistId}/{episode}/{sub|dub}` or `https://vidhawk.buzz/embed/mal/{malId}/{episode}/{sub|dub}`

Animated movies keep the movie route when a TMDB ID is available. AniList-only titles do not get a fabricated TMDB ID; they can use VidLink/VidHawk only when their real MAL/AniList identifiers are present. See the [BingeAPI documentation](https://bingeapi.com/docs/), [VidLink documentation](https://vidlink.pro/), [VidHawk documentation](https://vidhawk.buzz/), and [AniList API documentation](https://docs.anilist.co/) for provider-specific behavior.

## Project structure

```
src/
├── components/
│   ├── AdultGateModal.tsx  # Age confirmation + profile-password gate
│   ├── AdultHub.tsx        # Dedicated 18+ movie/anime browser
│   ├── AnimeHub.tsx        # Anime metadata, next-airing & genre browser
│   ├── DetailModal.tsx     # iframe player, details, seasons & episode stills
│   ├── SettingsModal.tsx   # Themes, Kids Mode, age & adult-access controls
│   └── ...                 # Existing navigation, rows, auth & legal UI
├── data/catalog.ts         # Small offline/demo fallback; not a provider catalog
├── types/index.ts          # Shared media, provider, episode & profile types
└── utils/
    ├── anilist.ts          # Paginated AniList GraphQL metadata & exact MAL mapping
    ├── catalog.ts          # Age classification and safe TMDB/AniList merging
    ├── player.ts           # BingeAPI, VidLink & VidHawk iframe URL builders
    ├── ratings.ts          # Certification provenance, adult flags & conservative rating merges
    ├── recommendations.ts  # Recommendations and declared-age/Kids Mode filters
    ├── storage.ts          # Browser-local profile/settings persistence
    └── tmdb.ts             # Paginated TMDB metadata, details & season episodes
```

## Quick start

```bash
npm install
npm run dev     # Vite binds to 0.0.0.0
npm run build   # Type-check and production build into dist/
```

Set `VITE_TMDB_API_KEY` to override the TMDB metadata key. AniList's public GraphQL endpoint does not require an API key for these read queries. The BingeAPI embed URL itself does not require an API key.

## Security & legal

- The existing demo auth uses browser-local password hashing, a math human-check, honeypot, and login lockout. These are demo controls, not a substitute for server-side authentication.
- `vercel.json` sets SPA rewrites and security headers.
- AintFlix does not host video files. Use only content and providers you are authorized to distribute; playback availability and licensing remain with the third-party sources.
