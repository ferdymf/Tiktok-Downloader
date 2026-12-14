/**
 * TikSave Optional Cloudflare Worker Proxy
 *
 * Benefits when deployed (free Cloudflare Workers tier = 100k req/day):
 * 1. Native file download with `Content-Disposition: attachment` (fixes cross-origin <a download> limits)
 * 2. Edge caching (60s per TikTok URL) to reduce upstream TikWM rate-limits
 * 3. SSRF-safe domain allowlist for both info lookup and media streaming
 * 4. Proper CORS headers restricted to configured allowed origin(s)
 */

interface Env {
  ALLOWED_ORIGIN?: string;
}

const ALLOWED_MEDIA_HOST_SUFFIXES = [
  'tikwm.com',
  'tikcdn.io',
  'tiktokcdn.com',
  'tiktokcdn-us.com',
  'tiktokcdn-eu.com',
  'tiktokv.com',
  'tiktokv.us',
  'tiktok.com',
  'byteoversea.com',
  'ibytedtos.com',
  'ibyteimg.com',
  'muscdn.com',
  'musical.ly',
];

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const configured = (env.ALLOWED_ORIGIN || '*').trim();
  const origin = request.headers.get('Origin') || '';
  const allowOrigin =
    configured === '*'
      ? '*'
      : configured
            .split(',')
            .map((s) => s.trim())
            .includes(origin)
        ? origin
        : configured.split(',')[0].trim();

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    Vary: 'Origin',
  };
}

function isValidTikTokTarget(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (u.username || u.password) return false;
    const h = u.hostname.toLowerCase();
    return (h === 'tiktok.com' || h.endsWith('.tiktok.com')) && u.pathname.length > 1;
  } catch {
    return false;
  }
}

function isAllowedMediaHost(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password) return false;
    const h = u.hostname.toLowerCase();
    // Block raw IPs / localhost
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.includes(':') || h === 'localhost') {
      return false;
    }
    return ALLOWED_MEDIA_HOST_SUFFIXES.some(
      (suffix) => h === suffix || h.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/\.{2,}/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[._-]+|[._-]+$/g, '')
      .slice(0, 120) || 'tiksave_media.mp4'
  );
}

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

async function handleInfo(request: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(request, env);
  const reqUrl = new URL(request.url);
  const target = (reqUrl.searchParams.get('url') || '').trim();

  if (!isValidTikTokTarget(target)) {
    return jsonResponse({ code: -1, msg: 'Invalid TikTok URL' }, 400, cors);
  }

  // Short Cloudflare Edge Cache (60s) per canonical URL to reduce rate-limits
  const cacheKey = new Request(`https://tiksave-cache.local/info?url=${encodeURIComponent(target)}`);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) {
    const res = new Response(cached.body, cached);
    Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  }

  const upstreamCandidates: Array<{ url: string; kind: 'tikwm' | 'hd-relay' }> = [
    {
      url: `https://www.tikwm.com/api/?url=${encodeURIComponent(target)}&hd=1`,
      kind: 'tikwm',
    },
    {
      url: `https://tiktok-downloader-seven-ruby.vercel.app/api/info?url=${encodeURIComponent(target)}`,
      kind: 'hd-relay',
    },
    {
      url: `https://tiktok-api-downloader-meki.vercel.app/api/meki?url=${encodeURIComponent(target)}`,
      kind: 'tikwm',
    },
  ];

  let lastStatus = 502;
  let lastErrorMsg = 'Upstream unavailable';

  for (const candidate of upstreamCandidates) {
    let upstream: Response;
    try {
      upstream = await fetch(candidate.url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'TikSave-Worker/4.1',
        },
      });
    } catch {
      lastStatus = 502;
      lastErrorMsg = 'Upstream network error';
      continue;
    }

    if (!upstream.ok) {
      lastStatus = upstream.status === 429 ? 429 : 502;
      lastErrorMsg = `Upstream error (${upstream.status})`;
      continue;
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('json')) {
      lastStatus = 502;
      lastErrorMsg = 'Invalid upstream format';
      continue;
    }

    const text = await upstream.text();
    let normalizedBody = text;
    let isSuccess = false;

    try {
      if (candidate.kind === 'hd-relay') {
        const raw = JSON.parse(text) as {
          ok?: boolean;
          id?: string;
          title?: string;
          author?: string;
          authorId?: string;
          cover?: string;
          duration?: number;
          size?: number;
          hdSize?: number;
          images?: string[];
          musicUrl?: string;
          hdplay?: string;
          sdplay?: string;
          play?: string;
          wmplay?: string;
        };
        if (!raw.ok) {
          lastStatus = 502;
          lastErrorMsg = 'HD relay returned error';
          continue;
        }
        isSuccess = true;
        normalizedBody = JSON.stringify({
          code: 0,
          msg: 'success',
          data: {
            id: raw.id,
            title: raw.title,
            cover: raw.cover,
            duration: raw.duration,
            size: raw.size,
            hd_size: raw.hdSize,
            hdplay: raw.hdplay,
            play: raw.sdplay || raw.play,
            wmplay: raw.wmplay,
            music: raw.musicUrl,
            images: raw.images,
            author: {
              unique_id: raw.authorId || raw.author || 'unknown',
              nickname: raw.author || undefined,
            },
          },
        });
      } else {
        const parsed = JSON.parse(text) as { code?: number };
        isSuccess = parsed.code === 0;
      }
    } catch {
      lastStatus = 502;
      lastErrorMsg = 'Malformed upstream JSON';
      continue;
    }

    const response = new Response(normalizedBody, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
        'X-Content-Type-Options': 'nosniff',
        ...cors,
      },
    });

    if (isSuccess) {
      await cache.put(cacheKey, response.clone());
    }
    return response;
  }

  return jsonResponse({ code: -1, msg: lastErrorMsg }, lastStatus, cors);
}

async function handleDownload(request: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(request, env);
  const reqUrl = new URL(request.url);
  const mediaUrl = (reqUrl.searchParams.get('url') || '').trim();
  const filename = sanitizeFilename(reqUrl.searchParams.get('filename') || 'tiksave_video.mp4');

  if (!isAllowedMediaHost(mediaUrl)) {
    return jsonResponse({ code: -1, msg: 'Disallowed media host' }, 400, cors);
  }

  const upstream = await fetch(mediaUrl, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'User-Agent': 'TikSave-Worker/4.0',
    },
  });

  if (!upstream.ok || !upstream.body) {
    return jsonResponse({ code: -1, msg: 'Media unavailable' }, 502, cors);
  }

  // Verify final redirected URL is still on an allowed CDN host
  if (upstream.url && !isAllowedMediaHost(upstream.url)) {
    return jsonResponse({ code: -1, msg: 'Blocked unsafe redirect' }, 403, cors);
  }

  const headers = new Headers(cors);
  headers.set(
    'Content-Type',
    upstream.headers.get('content-type') || 'application/octet-stream'
  );
  const contentLength = upstream.headers.get('content-length');
  if (contentLength) headers.set('Content-Length', contentLength);
  headers.set('Content-Disposition', `attachment; filename="${filename}"`);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', 'private, max-age=300');

  return new Response(upstream.body, { status: 200, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (request.method !== 'GET') {
      return jsonResponse({ code: -1, msg: 'Method not allowed' }, 405, corsHeaders(request, env));
    }

    const { pathname } = new URL(request.url);
    if (pathname === '/api/info') return handleInfo(request, env);
    if (pathname === '/api/download') return handleDownload(request, env);

    return jsonResponse({ ok: true, service: 'tiksave-worker' }, 200, corsHeaders(request, env));
  },
};
