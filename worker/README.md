# TikSave Cloudflare Worker Proxy (Opsional)

Worker tipis ini opsional dan dapat dideploy gratis di Cloudflare Workers untuk:
- **Unduhan file langsung** (`Content-Disposition: attachment`) agar browser mobile & desktop langsung menyimpan file tanpa membuka tab pemutar video.
- **Caching metadata 60 detik** di Cloudflare Edge untuk mengurangi risiko rate-limit pada API upstream.
- **Validasi SSRF ketat** (allowlist domain CDN TikTok/TikWM + pemeriksaan redirect akhir).

## Cara Deploy

1. Login Wrangler CLI:
   ```bash
   npx wrangler login
   ```
2. Deploy dari folder `worker/`:
   ```bash
   cd worker
   npx wrangler deploy
   ```
3. Set variabel environment `VITE_API_PROXY_URL` saat build frontend (atau di GitHub Actions → Repository Variables):
   ```bash
   VITE_API_PROXY_URL=https://tiksave-proxy.<subdomain>.workers.dev npm run build:pages
   ```
