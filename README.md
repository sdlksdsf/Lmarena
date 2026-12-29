# AintFlix 🎬✨

A React 18 + TypeScript streaming interface inspired by Netflix and Crunchyroll, with TMDB/AniList metadata, iframe sources, smart recommendations, and profile-based content filters.

## What is implemented

- **Provider-backed catalog expansion** — TMDB movie/TV pages and AniList anime pages load automatically as the viewport approaches the end of the catalog, with exact provider IDs and deduplication. A bounded five-page initial batch is followed by sequential automatic page requests and duplicate-request guards; search uses the same loading behavior. The number of visible, age-eligible entries depends on provider responses and rating verification; no fixed 2,000-title count is claimed.
- **Responsive scrolling and large grids** — horizontal rows have visible left/right buttons on desktop and touch screens, keyboard arrow-key support, and edge-state handling. Large movie, series, anime, and adult grids automatically reveal cards in batches of 60 as you scroll, without manual pagination buttons.
- **Real metadata and artwork** — TMDB posters/backdrops, cast, ratings, season summaries, episode names, air dates, runtimes, and episode stills are used when supplied. AniList supplies anime artwork, episode counts, AniList/MAL IDs, and explicit `isAdult` flags. Artwork is restricted to validated HTTPS TMDB/AniList image URLs, with broken-image fallbacks and no-referrer loading.
- **Accurate unknowns** — TMDB list responses commonly omit certifications, so the app requests bounded detail checks instead of inventing a rating. Unknown external certifications are hidden from under-18 profiles and Kids Mode. After the detail check leaves a rating unresolved, eligible adult profiles (declared age 18 or older, Kids Mode off) can play with the caution label; explicitly mature NC-17, TV-MA, and 18+ titles still require the dedicated adult unlock. Their labels read **“Caution: rating not verified”** instead of presenting them as certified or moving them into the 18+ section. AniList `isAdult` is retained as an explicit 18+ flag, not converted into a fabricated `R`/`TV-MA` certification. Missing dates, runtimes, episode counts, schedules, track lists, and artwork are left unknown instead of fabricated.
- **Season and episode browser** — TMDB season counts and episode metadata are loaded on demand. Season 0 specials are not offered because the documented embed routes use one-based seasons/episodes. Real episode stills appear when TMDB provides them.
- **Anime hub** — AniList and TMDB anime/animated-film metadata, exact-title MAL/AniList mapping where possible, and next-airing information when AniList supplies it. SUB/DUB and weekly schedule filters never invent availability.
- **Iframe playback only** — BingeAPI remains the default source, VidLink is an optional source, and VidHawk is an experimental optional anime source for entries with a real AniList or MAL ID. There is no custom direct-media/Netflix-style player and no trailer fallback.
- **Age-tier catalog** — verified R-rated titles are available to 17+ profiles; NC-17, TV-MA, and explicit 18+ movies and anime are excluded from regular rows. The dedicated 18+ section requires an adult profile, Kids Mode off, an age confirmation, and the current profile password. Adult navigation and settings controls are omitted for under-18 profiles and Kids Mode. The 18+ hub separates **Movies**, **Series**, **Anime**, and **Other Mature** using TMDB NC-17 movie discovery, TV detail verification, AniList `isAdult` flags, and only source-supplied adult/mature/other genre tags for the last section.
- **Existing app features** — recommendations, watch history/watchlist, themes, Dolby Atmos Web Audio processing, responsive navigation, and local demo fallback.

## Important limits

- A metadata page or embed-route documentation is not a guarantee that a playable stream exists. Provider availability, licensing, SUB/DUB tracks, and episode coverage depend on the third-party provider and title. VidHawk remains an experimental route option; route construction is not playback verification.
- The supplied BingeAPI value is an embed URL, not a separate API key. No TMDB key is hardcoded in source; configure `VITE_TMDB_API_KEY` through the environment. Because this is a static client, environment values are visible to browser users; use a server-side metadata proxy if a key must remain private.
- **The current account, declared age, password hash, settings, and adult unlock are browser-local.** The password gate improves the UI flow but is not a security boundary, independent age verification, or a bypass-proof control. Adult unlock is session-only and is requested again after reload/sign-in. Strict production enforcement requires a trusted server/backend with verified account and age state.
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
    ├── catalog.ts          # Provider-ID preservation and safe TMDB/AniList merging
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

Copy `.env.example` to `.env` and set `VITE_TMDB_API_KEY` for live TMDB metadata. AniList's public GraphQL endpoint does not require an API key for these read queries. The BingeAPI embed URL itself does not require an API key. General catalog requests exclude explicit metadata and perform bounded TMDB detail checks; only the dedicated adult browser opts into explicit metadata. Without a TMDB key, the disclosed offline demo fallback remains available.

## Apps, downloads & release status

The repository now contains the source projects for three packaging paths:

- **Android and iOS:** Capacitor 8.7.2 projects in `android/` and `ios/`, configured by `capacitor.config.ts`. The web bundle is copied with `npx cap sync`; it is not a web-only substitute for the native projects.
- **Windows, macOS, and Linux desktop:** Electron in `electron/main.cjs`, with electron-builder targets and configuration in `electron-builder.yml`.
- **Installable web fallback:** `public/manifest.webmanifest`, `public/sw.js`, and the icons in `public/icons/`. The `/download` page links to native releases and provides browser installation instructions. A PWA does not replace a signed native app.

**Current delivery status:** CI produces a debug-signed Android APK and an unsigned Windows NSIS installer as evaluation artifacts in the `native-test` prerelease. The iOS simulator build and unsigned archive attempt also run in CI. These are test artifacts, not signed production or store releases. No signed AAB/IPA, real-device installation test, store submission, store approval, or live device playback test is claimed. The Capacitor identifier `app.aintflix.mobile` is a placeholder and must be replaced with a reverse-DNS identifier controlled by the app owner before store submission. Update `capacitor.config.ts` and the corresponding Android `applicationId` and iOS `PRODUCT_BUNDLE_IDENTIFIER` together.

### Build the web and native source projects

Use a supported Node.js version (Capacitor CLI 8.7.2 requires Node 22 or newer):

```bash
npm ci
npm run build
npm run build:native       # build dist/ and synchronize Android + iOS assets
# Or synchronize just one platform:
npm run native:android
npm run native:ios
```

Android requires JDK 21 and an Android SDK (the generated Capacitor project uses Java 21 compatibility). On a configured Android development machine:

```bash
cd android
./gradlew assembleDebug    # debug-signed APK for testing, not a store release
./gradlew assembleRelease  # release output; signing must be configured first
```

A Play Store release normally needs an owner-controlled release key and an AAB. For a protected local/CI signing setup, set `AINTFLIX_ANDROID_KEYSTORE` (absolute keystore path), `AINTFLIX_ANDROID_STORE_PASSWORD`, `AINTFLIX_ANDROID_KEY_ALIAS`, and `AINTFLIX_ANDROID_KEY_PASSWORD`; `android/app/build.gradle` opts into that signing config only when the keystore variable is present. Alternatively configure signing in Android Studio. Do not commit a keystore, key password, or signing credential. Test installation and playback on a real Android device before publishing.

iOS requires macOS and Xcode. Open `ios/App/App.xcodeproj` in Xcode, resolve the Capacitor Swift packages, select a development team and an owner-controlled bundle identifier, then use Xcode's archive and App Store Connect distribution flow. An unsigned archive or simulator build is not evidence of TestFlight/App Store approval.

Desktop packaging commands are:

```bash
npm run dist:win           # run on Windows for the NSIS installer
npm run dist:linux         # run on Linux for the AppImage
npm run dist:mac           # run on macOS for the DMG
```

Outputs are written to the ignored `release/` directory. Windows code signing requires an appropriate certificate and electron-builder signing environment; an unsigned NSIS installer is only a test artifact. macOS signing/notarization and Apple Developer distribution are separate steps.

### Publish verified downloads

1. Build and test the artifact on its target operating system and device.
2. Sign it with the owner's credentials where required.
3. Upload the verified artifact to a controlled host, such as a GitHub release, or provide the App Store Connect/TestFlight link for iOS.
4. Set the corresponding public URL in `.env` (see `.env.example`) and rebuild/redeploy the site. Do not put signing keys in `VITE_` variables; browser environment values are visible to users.
5. Check every link and perform an installation/playback smoke test before describing a download as ready.

The download page deliberately says **signing / release pending** when no direct URL is configured. Its release links do not assert that an APK, IPA, or EXE exists.

For an authorized maintainer, the **Native builds** workflow can be dispatched manually for a branch. After the Android and Windows jobs succeed, its publisher creates or updates the clearly labeled `native-test` prerelease with SHA-256 checksums. Ordinary pull-request runs never publish releases. This publisher does not create a signed production release or submit anything to a store.

Official packaging references used for this implementation include the [Capacitor documentation](https://capacitorjs.com/docs), [Capacitor configuration](https://capacitorjs.com/docs/config), [electron-builder configuration](https://www.electron.build/docs/configuration), [electron-builder Windows targets](https://www.electron.build/docs/win/), and [MDN PWA installability guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## Security & legal

- The existing demo auth uses browser-local password hashing, a local human-check delay, honeypot, and login lockout. The human-check is not a third-party CAPTCHA, and these are demo controls, not a substitute for server-side authentication.
- `vercel.json` sets SPA rewrites, a restrictive Content Security Policy, and security headers. The policy allows only the metadata/API, artwork, and configured iframe providers used by the app; third-party playback compatibility still depends on those providers.
- Remote poster, banner, cast, and episode-still URLs are validated before rendering. React text rendering remains escaped; no provider HTML is injected with `dangerouslySetInnerHTML`.
- AintFlix does not host video files. Use only content and providers you are authorized to distribute; playback availability and licensing remain with the third-party sources.
