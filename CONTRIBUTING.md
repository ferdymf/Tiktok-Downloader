# Contributing to TikSave

Contributions, bug reports, and feature ideas are welcome!

## Development Setup

1. Install Node.js (`20+` recommended) and npm.
2. Clone and test locally:
   ```bash
   git clone https://github.com/ferdymf/Tiktok-Downloader.git
   cd Tiktok-Downloader
   npm install
   npm run dev
   ```

## Before Opening a Pull Request

Please make sure all checks pass cleanly:

```bash
npm run typecheck
npm test
npm run build:pages
```

> If your change modifies anything inside `src/`, run `npm run build:pages` before committing so the root GitHub Pages bundle (`index.html`, `sw.js`, `assets/`) stays in sync with `dist/`.

## Guidelines

- Keep the UI minimalist, mobile-first, and true `#000000` AMOLED dark with zero render-blocking external fonts.
- Never introduce inline scripts or loosen the production Content Security Policy (`vite.config.ts`).
- Keep URL parsing, API normalization, and filename sanitization covered by Vitest unit tests (`src/__tests__/`).
