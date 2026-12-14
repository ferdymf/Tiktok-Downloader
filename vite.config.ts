import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = __dirname;
const SRC_DIR = path.resolve(ROOT_DIR, 'src');

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "connect-src 'self' https:",
  "media-src 'self' https: blob:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/**
 * Serves root-level static PWA files (icons/, manifest.json, sw.js) during `vite dev`
 * without duplicating them into a separate public/ directory.
 */
function serveRootStaticPlugin(): Plugin {
  const mimeTypes: Record<string, string> = {
    '.png': 'image/png',
    '.json': 'application/manifest+json; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
  };

  return {
    name: 'serve-root-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0];
        if (
          !rawUrl.startsWith('/icons/') &&
          rawUrl !== '/manifest.json' &&
          rawUrl !== '/sw.js'
        ) {
          return next();
        }
        const safeRel = path.normalize(rawUrl).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
        const filePath = path.resolve(ROOT_DIR, safeRel);
        if (!filePath.startsWith(ROOT_DIR + path.sep) || !fs.existsSync(filePath)) {
          return next();
        }
        const ext = path.extname(filePath);
        res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

/**
 * Injects strict Content-Security-Policy meta tag on production builds only,
 * keeping Vite HMR working seamlessly during local development.
 */
function productionCspPlugin(): Plugin {
  let isBuild = false;
  return {
    name: 'production-csp',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    transformIndexHtml(html) {
      if (!isBuild) return html;
      return html.replace(
        '<!-- __PROD_CSP__ -->',
        `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`
      );
    },
  };
}

export default defineConfig({
  root: SRC_DIR,
  base: './',
  publicDir: false,
  plugins: [react(), tailwindcss(), serveRootStaticPlugin(), productionCspPlugin()],
  build: {
    outDir: path.resolve(ROOT_DIR, 'dist'),
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false,
  },
});
