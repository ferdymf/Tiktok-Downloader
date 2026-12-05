<div align="center">

# 📱 TikSave

**Watermark-free TikTok video & MP3 downloader built as an installable Progressive Web App.**

[![Live Demo](https://img.shields.io/badge/Demo-Live-brightgreen.svg)](https://ferdymf.github.io/Tiktok-Downloader/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8.svg)](https://ferdymf.github.io/Tiktok-Downloader/)
[![React + Vite](https://img.shields.io/badge/React-Vite-61DAFB.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-AMOLED%20Dark-38B2AC.svg)](https://tailwindcss.com/)

*Download TikTok videos without watermark in HD, SD, or MP3 audio — mobile-first AMOLED dark UI with offline detection, local history, and home-screen installation.*

**[Open Live App →](https://ferdymf.github.io/Tiktok-Downloader/)**

</div>

---

## Features

- **No-Watermark Downloads**: Save TikTok videos in **HD**, **SD**, or extract **MP3 audio** directly from the browser.
- **One-Tap Clipboard Paste**: Built-in clipboard button on the URL field for quick mobile use.
- **Local Download History**: Keeps recent downloads in `localStorage` — no account or backend database required.
- **Installable PWA**: Full `manifest.json` + custom `sw.js` Service Worker with app icons (`72px`–`512px`, maskable support) and app shortcuts (*Download Video* & *Download History*).
- **Mobile-First AMOLED Dark UI**: Pure dark theme (`#0a0a0f`) designed for OLED displays, with pull-to-refresh and offline connection indicators.
- **GitHub Pages Ready**: Includes `.nojekyll` and `404.html` SPA routing fallback so client-side routes (such as `/history`) work seamlessly on GitHub Pages.

---

## How to Use

1. Open TikTok, tap **Share → Copy Link** on any video.
2. Open **[TikSave](https://ferdymf.github.io/Tiktok-Downloader/)** and tap the paste icon in the URL input.
3. Choose **HD**, **SD**, or **MP3** and tap **Download**.

### Install to Home Screen (PWA)
- **Android (Chrome)**: Open TikSave → tap the menu (`⋮`) → **Add to Home screen**.
- **iOS (Safari)**: Open TikSave → tap **Share** → **Add to Home Screen**.

---

## Technical Architecture

### Service Worker Caching Strategy (`sw.js`)
| Request Type | Strategy |
|---|---|
| Static assets (`/assets/`, `/icons/`, JS/CSS/images/fonts) | **Cache First** (dynamic caching for hashed Vite bundles) |
| HTML navigation | **Network First** with cache and `./index.html` offline fallback |
| External API requests | **Network Only** with `503` JSON offline error response |

Service Worker activation is controlled via `postMessage({ type: 'SKIP_WAITING' })` to avoid disrupting active downloads mid-session.

### Cache Busting (`deploy.js`)
When building from Vite source (`dist/`), running `node deploy.js` after `vite build`:
1. Generates a unique build timestamp.
2. Replaces `__BUILD_TIMESTAMP__` inside `dist/sw.js` so old caches are evicted automatically on activation.
3. Writes `dist/build-info.json` for release debugging.

### SPA Routing on GitHub Pages
- **`404.html`** captures deep paths (e.g. `/history`) into `sessionStorage` and redirects to root.
- **`index.html`** restores the path before the React router mounts.

---

## Repository Structure

```text
Tiktok-Downloader/
├── index.html          # SPA entry point
├── 404.html            # GitHub Pages SPA routing fallback
├── manifest.json       # PWA manifest (icons, shortcuts, display settings)
├── sw.js               # Service Worker (precaching & offline handling)
├── deploy.js           # Post-build cache timestamp injector for dist/sw.js
├── .nojekyll           # Disables Jekyll processing on GitHub Pages
├── assets/             # Compiled Vite JS & CSS bundles
└── icons/              # PWA icons (72x72 through 512x512)
```

> **Note**: `manifest.json` references optional narrow screenshots (`screenshots/home.png` and `screenshots/result.png`, `390×844 px`) for rich Android install prompts; if omitted, PWA installation still works normally.

---

## Deploying Your Own Copy on GitHub Pages

1. Fork or clone this repository:
   ```bash
   git clone https://github.com/ferdymf/Tiktok-Downloader.git
   ```
2. Push to GitHub and open **Settings → Pages**.
3. Set **Source** to branch `main`, folder `/ (root)`, and click **Save**.
