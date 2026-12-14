<div align="center">

# 📱 TikSave

**Watermark-free TikTok video, photo slideshow & MP3 downloader built as a fast, pure-AMOLED Progressive Web App.**

[![Live Demo](https://img.shields.io/badge/Demo-Live-brightgreen.svg)](https://ferdymf.github.io/Tiktok-Downloader/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8.svg)](https://ferdymf.github.io/Tiktok-Downloader/)
[![React + Vite + TS](https://img.shields.io/badge/React%2019-Vite%206%20%2B%20TS-61DAFB.svg)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4%20AMOLED-38B2AC.svg)](https://tailwindcss.com/)

*Download TikTok videos without watermark in HD, SD, Photo Slideshow, or MP3 audio — true `#000000` AMOLED dark UI, Web Share Target, offline support, local history, and zero inline scripts.*

**[Open Live App →](https://ferdymf.github.io/Tiktok-Downloader/)**

</div>

---

## Features

- **No-Watermark Video, Slideshow & MP3**: Download HD/SD video (distinct streams with file sizes), individual TikTok Photo Slideshow images, or MP3 audio.
- **Smart URL Extraction & One-Tap Paste**: Automatically extracts TikTok links even when pasted together with captions/share text (`www`, `m`, `vm`, `vt`, `tiktok.com`).
- **PWA Web Share Target**: On Android, install TikSave and share directly from the TikTok app (**Share → TikSave**) without manual copy-paste.
- **Progress Download Engine**: Fetches via CORS stream with live progress bar and cancellation support, with optional Cloudflare Worker proxy (`worker/`) for native `Content-Disposition: attachment` downloads.
- **Local Download History**: Deduplicated by video ID in `localStorage` with expired-thumbnail fallbacks and touch-friendly item removal.
- **True `#000000` AMOLED UI & Security**: Zero render-blocking webfont waterfall, strict production Content Security Policy (CSP), `no-referrer` policy, validated API URLs, and accessible keyboard focus indicators.
- **Safe Service Worker Updates**: Automatic cache busting via build timestamp + in-app update prompt (`SKIP_WAITING`).

---

## Development & Scripts

```bash
npm install          # Install dependencies
npm run dev          # Run local Vite dev server with HMR
npm run typecheck    # Run TypeScript strict type check
npm test             # Run Vitest unit tests
npm run build        # Build dist/ (for GitHub Actions / preview)
npm run build:pages  # Build dist/ and sync root index.html, sw.js, assets/ for GitHub Pages main/root
npm run preview      # Preview production dist/ locally
```

---

## Repository Structure

```text
Tiktok-Downloader/
├── src/
│   ├── index.html          # Clean HTML template (CSP injected on production build)
│   ├── main.tsx            # React 19 entry point
│   ├── App.tsx             # Main SPA shell
│   ├── sw.js               # Service Worker template (__BUILD_TIMESTAMP__ injected at build)
│   ├── components/         # Modular accessible UI components
│   ├── hooks/              # ToastProvider, History, TikTok fetch (AbortController), SW, PTR
│   ├── lib/                # Strict URL parser, API normalizer, download engine, formatters
│   ├── styles/index.css    # Tailwind v4 + pure AMOLED #000000 styles
│   └── __tests__/          # Vitest unit tests
├── worker/                 # Optional Cloudflare Worker proxy (attachment download + edge cache)
├── .github/workflows/      # Automated test, build & GitHub Pages deployment
├── icons/                  # Optimized PNG icons (72–512px) + dedicated maskable icons
├── manifest.json           # PWA manifest (#000000, separate maskable icons, share_target)
├── 404.html                # Loop-safe GitHub Pages fallback
├── deploy.js               # Post-build SW cache-busting & root sync script
├── index.html              # Built production entry (synced for GitHub Pages main/root)
├── sw.js                   # Built Service Worker with real cache timestamp
└── assets/                 # Compiled Vite JS & CSS bundles
```

---

## Deployment

### Option A — GitHub Pages (`main` branch `/ (root)`)
1. Run `npm run build:pages` after code changes so root `index.html`, `sw.js`, and `assets/` stay synced.
2. Push to `main` and configure **Settings → Pages → Source: Deploy from a branch (`main`, `/ (root)`)**.

### Option B — GitHub Actions (Recommended)
1. Push to `main` and configure **Settings → Pages → Source: GitHub Actions**.
2. `.github/workflows/deploy.yml` automatically runs `typecheck`, `test`, `build`, and deploys `dist/`.
3. *(Optional)* Deploy [`worker/`](worker/README.md) to Cloudflare Workers and set repository variable `VITE_API_PROXY_URL`.
