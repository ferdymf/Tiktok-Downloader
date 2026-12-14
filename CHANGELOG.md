# Changelog

All notable changes to `TikSave` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.1.0] - 2026-12-14

### Added
- **True HD (Original) vs Standard SD Selection**: Added an HD-capable CORS relay (`tiktok-downloader-seven-ruby.vercel.app/api/info`) ahead of SD-only fallbacks so users in geo-blocked regions can choose between **Video HD (Asli)** (full original resolution, e.g. 1080p) and **Video SD** (standard H.264) plus **Audio MP3**, complete with per-stream file sizes.
- **Worker HD Relay Support**: Added the same HD-capable fallback relay to the optional Cloudflare Worker (`worker/src/index.ts`), normalizing responses into the standard envelope.

### Changed
- **Cleaner Preview Metadata Badges**: When an upstream relay omits view/like counts, `VideoPreview` now displays clean **HD Asli Tersedia** / **Tanpa Watermark** / **Slideshow** pills instead of `0` counters.

## [4.0.1] - 2026-12-14

### Fixed
- **Automatic Multi-Provider Fallback for `HTTP 403`**: Added automatic failover from direct `tikwm.com` to a CORS-enabled relay (`tiktok-api-downloader-meki.vercel.app`) and an independent SSSTik fallback (`tiktok-downbloder.vercel.app`) with TikTok `oEmbed` metadata enrichment when direct upstream access is geo/IP-blocked with `HTTP 403`.
- **Per-Session 403 Cooldown**: Cached blocked upstream providers in memory for 10 minutes so subsequent lookups bypass repeated `HTTP 403` failures immediately.
- **Worker Upstream Resilience**: Updated the optional Cloudflare Worker (`worker/`) with the same upstream fallback chain and added `tikcdn.io` / `tiktokv.us` to the SSRF-safe media host allowlist.

## [4.0.0] - 2026-12-14

### Added
- **Modular TypeScript Source (`src/`)**: Rebuilt the entire app from scratch with React 19, TypeScript, Vite 6, Tailwind CSS v4, and Vitest unit/integration tests.
- **TikTok Photo Slideshow Support**: Detects multi-photo posts (`images[]`) and renders an individual-photo download gallery alongside HD/SD video and MP3 audio.
- **PWA Web Share Target**: Share directly from the TikTok app on Android (**Share → TikSave**) with automatic URL extraction from caption/share text.
- **Optional Cloudflare Worker Proxy (`worker/`)**: Thin edge proxy with 60s metadata caching, strict SSRF host allowlisting, and native `Content-Disposition: attachment` downloads.
- **In-App Service Worker Update Prompt**: Detects new builds via timestamped cache versioning and reloads cleanly on demand (`SKIP_WAITING`).
- **CI & Automated Releases**: Added GitHub Actions CI (`typecheck`, `test`, `build`, `npm audit`) and tag-driven GitHub Releases with `SHA256SUMS.txt` verification.

### Changed
- **True `#000000` AMOLED UI & Performance**: Removed render-blocking external webfonts, heavy `backdrop-filter` blur layers, and compositor-thrashing root transforms; optimized all PWA icons (including dedicated maskable icons and a true 512×512 PNG).
- **Honest Download & Quality Selection**: Removed duplicate fake HD entries when `hdplay` is unavailable or matches `play`, added live streaming CORS download progress with cancel support, and surfaced a clear fallback when the CDN blocks CORS.
- **Reliable Local History & Pull-to-Refresh**: Switched history deduplication to TikTok video IDs with expired-thumbnail fallbacks and `QuotaExceededError` recovery; respected scrollable inner containers and `touchcancel` on pull-to-refresh.

### Fixed
- Fixed corrupted 0-byte `icons/icon-152x152.png`, oversized 1024×1024 `icon-512x512.png`, and broken `manifest.json` screenshot references.
- Fixed stale-request race conditions using `AbortController` with a 15-second timeout and `Content-Type` JSON response guards.
- Fixed infinite redirect loops on custom domains in `404.html` and mobile input placeholder clipping.

### Security
- Eliminated inline scripts and injected a strict production Content Security Policy (`script-src 'self'`) with `no-referrer`.
- Replaced loose regex URL matching with strict `new URL()` TikTok hostname validation and HTTPS-only media URL enforcement.
- Hardened filename sanitization against `..` path traversal in both client and Worker download flows.
