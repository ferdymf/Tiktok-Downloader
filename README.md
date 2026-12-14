<div align="center">

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="docs/logo-light.svg" />
    <img src="docs/logo-dark.svg" alt="TikSave" width="240" />
  </picture>
</p>

**Minimalist, fast TikTok video, photo slideshow & MP3 downloader PWA.**

[![CI](https://github.com/ferdymf/Tiktok-Downloader/actions/workflows/ci.yml/badge.svg)](https://github.com/ferdymf/Tiktok-Downloader/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ferdymf/Tiktok-Downloader?label=Release)](https://github.com/ferdymf/Tiktok-Downloader/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-white.svg)](LICENSE)
[![Live App](https://img.shields.io/badge/Live-GitHub%20Pages-fe2c55.svg)](https://ferdymf.github.io/Tiktok-Downloader/)

*Built with [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vite.dev/), and [Tailwind CSS v4](https://tailwindcss.com/) — watermark-free HD/SD downloads, photo slideshows, MP3 audio, and a pure `#000000` AMOLED UI.*

</div>

---

<p align="center">
  <img src="preview.png" alt="TikSave pure AMOLED TikTok downloader PWA preview" width="85%" />
</p>

> True `#000000` AMOLED interface with zero render-blocking fonts, strict production CSP, and instant access on [**GitHub Pages**](https://ferdymf.github.io/Tiktok-Downloader/).

## Features

- **No-Watermark Video, Slideshow & MP3**: Download distinct HD/SD streams (with file sizes), individual TikTok Photo Slideshow images, or MP3 audio.
- **Smart URL Extraction & One-Tap Paste**: Extracts valid TikTok links automatically even when pasted alongside captions or share text (`www`, `m`, `vm`, `vt`, `tiktok.com`).
- **Android Web Share Target**: Install as a PWA and share straight from the TikTok app (**Share → TikSave**) without manual copy-paste.
- **Streaming Progress & Safe Cancel**: Downloads over CORS with live progress and cancellation, plus an optional Cloudflare Worker proxy (`worker/`) for native `Content-Disposition: attachment` saves.
- **Private Local History**: Stores recent downloads in `localStorage` deduplicated by video ID, with expired-thumbnail fallbacks and quota-safe recovery.
- **Offline-Ready PWA Updates**: Timestamped Service Worker cache invalidation with an in-app update banner (`SKIP_WAITING`).
- **Hardened by Default**: Strict production Content Security Policy (`script-src 'self'`), `no-referrer`, strict `new URL()` host validation, and path-traversal-safe filenames.

---

## Usage

1. Open [**TikSave Live**](https://ferdymf.github.io/Tiktok-Downloader/) in any modern mobile or desktop browser.
2. Paste a TikTok video, slideshow, or share link (or tap the **Paste** button), then press **Ambil**.
3. Pick **HD**, **SD**, **Audio MP3**, or individual slideshow photos to download.

> **Install as App (PWA)**: On Android/Chrome or desktop Chromium, tap **Install** from the prompt or browser menu; on iOS Safari, choose **Share → Add to Home Screen**. Once installed on Android, TikSave appears directly in TikTok's **Share** sheet.

---

## Self-Hosting

### Local Development

```bash
git clone https://github.com/ferdymf/Tiktok-Downloader.git
cd Tiktok-Downloader
npm install
npm run dev
```

### Build & Deploy

```bash
npm run build         # Build self-contained dist/ (for static hosts / GitHub Actions)
npm run build:pages   # Build dist/ and sync root index.html, sw.js, assets/ for GitHub Pages
npm run preview       # Preview production dist/ locally on http://localhost:4173
```

> Prebuilt static `dist/` archives are also available on [**GitHub Releases**](https://github.com/ferdymf/Tiktok-Downloader/releases/latest) with `SHA256SUMS.txt` checksums.

<details>
<summary>Optional: Cloudflare Worker proxy for direct attachment downloads</summary>

Deploy [`worker/`](worker/README.md) to enable native `Content-Disposition: attachment` file downloads on mobile browsers and 60-second edge caching:

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Then build the frontend pointing to your worker URL (or set `VITE_API_PROXY_URL` in GitHub Repository Variables):

```bash
VITE_API_PROXY_URL=https://tiksave-proxy.<subdomain>.workers.dev npm run build:pages
```

</details>

---

## Configuration

| Variable | Location | Purpose |
|---|---|---|
| `VITE_API_PROXY_URL` | Frontend build / Repo Variable | Optional Cloudflare Worker URL for proxied metadata & attachment downloads |
| `ALLOWED_ORIGIN` | `worker/wrangler.toml` | Allowed CORS origin for the Worker proxy (default: `https://ferdymf.github.io`) |

---

## Troubleshooting

- **Video opens in a new tab instead of downloading**: Some TikTok CDNs block browser CORS fetches; TikSave falls back to opening the direct stream cleanly. Deploy the optional [`worker/`](worker/README.md) proxy to force native attachment downloads.
- **History thumbnails stop loading later**: TikTok CDN cover URLs expire over time; TikSave automatically falls back to a clean placeholder while keeping the original link reusable.
- **Private or deleted videos fail to fetch**: Only publicly accessible TikTok posts can be resolved without login.
- **Old version still cached**: Tap the in-app **Perbarui** banner when a new Service Worker is ready, or pull down to refresh.

---

## Development & License

```bash
npm run typecheck && npm test && npm run build:pages
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and [LICENSE](LICENSE) (MIT).
