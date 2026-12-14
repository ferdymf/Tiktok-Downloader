/**
 * deploy.js
 *
 * Post-build script run after `vite build`:
 *   - `node deploy.js`              -> prepares self-contained `dist/` (injects SW timestamp, copies static PWA files)
 *   - `node deploy.js --sync-root`  -> also syncs built `index.html`, `assets/`, and `sw.js` to repo root
 *                                      so GitHub Pages `main / (root)` serves the latest build with zero stale bundles.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = __dirname;
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const SW_TEMPLATE_PATH = path.resolve(ROOT_DIR, 'src', 'sw.js');
const SYNC_ROOT = process.argv.includes('--sync-root');

if (!fs.existsSync(DIST_DIR)) {
  console.error('[deploy] Folder dist/ tidak ditemukan. Jalankan `vite build` terlebih dahulu.');
  process.exit(1);
}

if (!fs.existsSync(SW_TEMPLATE_PATH)) {
  console.error('[deploy] Template src/sw.js tidak ditemukan.');
  process.exit(1);
}

const buildTimestamp = Date.now().toString();

// 1. Generate dist/sw.js with unique build timestamp for automatic cache invalidation
const swTemplate = fs.readFileSync(SW_TEMPLATE_PATH, 'utf8');
if (!swTemplate.includes('__BUILD_TIMESTAMP__')) {
  console.error('[deploy] Placeholder __BUILD_TIMESTAMP__ tidak ditemukan di src/sw.js.');
  process.exit(1);
}
const swBuilt = swTemplate.replace(/__BUILD_TIMESTAMP__/g, buildTimestamp);
fs.writeFileSync(path.join(DIST_DIR, 'sw.js'), swBuilt, 'utf8');
console.log('[deploy] dist/sw.js dibuat dengan cache version:', buildTimestamp);

// 2. Copy static root PWA files into dist/ so dist/ is 100% self-contained
const staticFiles = ['manifest.json', '404.html', '.nojekyll'];
for (const file of staticFiles) {
  const srcPath = path.join(ROOT_DIR, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(DIST_DIR, file));
  }
}

const rootIconsDir = path.join(ROOT_DIR, 'icons');
const distIconsDir = path.join(DIST_DIR, 'icons');
if (fs.existsSync(rootIconsDir)) {
  fs.cpSync(rootIconsDir, distIconsDir, { recursive: true, force: true });
}

// 3. Write dist/build-info.json for release verification
const distAssetsDir = path.join(DIST_DIR, 'assets');
const builtAssets = fs.existsSync(distAssetsDir)
  ? fs.readdirSync(distAssetsDir).sort()
  : [];

const buildInfo = {
  timestamp: buildTimestamp,
  date: new Date().toISOString(),
  cacheVersion: `tiksave-static-${buildTimestamp}`,
  assets: builtAssets,
};

fs.writeFileSync(
  path.join(DIST_DIR, 'build-info.json'),
  `${JSON.stringify(buildInfo, null, 2)}\n`,
  'utf8'
);
console.log('[deploy] dist/build-info.json ditulis. Aset:', builtAssets.join(', '));

// 4. Optional: sync built output to repo root for GitHub Pages `main / (root)` mode
if (SYNC_ROOT) {
  const rootAssetsDir = path.join(ROOT_DIR, 'assets');
  if (fs.existsSync(rootAssetsDir)) {
    fs.rmSync(rootAssetsDir, { recursive: true, force: true });
  }
  if (fs.existsSync(distAssetsDir)) {
    fs.cpSync(distAssetsDir, rootAssetsDir, { recursive: true });
  }
  fs.copyFileSync(path.join(DIST_DIR, 'index.html'), path.join(ROOT_DIR, 'index.html'));
  fs.copyFileSync(path.join(DIST_DIR, 'sw.js'), path.join(ROOT_DIR, 'sw.js'));
  console.log('[deploy] Root repo disinkronkan (index.html, sw.js, assets/) untuk GitHub Pages.');
}
