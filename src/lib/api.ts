import type { DownloadOption, TikTokMediaData } from '../types';
import { sanitizeFilename } from './format';
import { extractTikTokUrl, isSafeMediaUrl } from './tiktokUrl';

const DEFAULT_TIMEOUT_MS = 15_000;
const BLOCKED_COOLDOWN_MS = 10 * 60_000;
const OEMBED_TIMEOUT_MS = 3_000;

const TIKWM_DIRECT_ENDPOINT = 'https://www.tikwm.com/api/';
const TIKWM_HD_RELAY_ENDPOINT = 'https://tiktok-downloader-seven-ruby.vercel.app/api/info';
const TIKWM_RELAY_ENDPOINT = 'https://tiktok-api-downloader-meki.vercel.app/api/meki';
const ALT_SSSTIK_ENDPOINT = 'https://tiktok-downbloder.vercel.app/';
const TIKTOK_OEMBED_ENDPOINT = 'https://www.tiktok.com/oembed';

type ProviderId = 'proxy' | 'tikwm-direct' | 'tikwm-hd-relay' | 'tikwm-relay' | 'alt-ssstik';

interface ApiProvider {
  id: ProviderId;
  buildUrl: (validTikTokUrl: string) => string;
  parse: (payload: unknown, validTikTokUrl: string) => TikTokMediaData;
}

const providerCooldownUntil = new Map<ProviderId, number>();

export function resetProviderCooldowns(): void {
  providerCooldownUntil.clear();
}

interface RawTikWmData {
  id?: string | number;
  title?: string;
  cover?: string;
  origin_cover?: string;
  duration?: number;
  play?: string;
  hdplay?: string;
  wmplay?: string;
  music?: string;
  size?: number;
  hd_size?: number;
  digg_count?: number;
  comment_count?: number;
  play_count?: number;
  images?: unknown[];
  author?: {
    unique_id?: string;
    nickname?: string;
  };
}

interface RawTikWmEnvelope {
  code?: number;
  msg?: string;
  data?: RawTikWmData;
}

interface RawTikWmHdRelayEnvelope {
  ok?: boolean;
  error?: string;
  id?: string | number;
  title?: string;
  author?: string;
  authorId?: string;
  cover?: string;
  duration?: number;
  size?: number;
  hdSize?: number;
  isPhoto?: boolean;
  images?: unknown[];
  musicUrl?: string;
  play?: string;
  hdplay?: string;
  sdplay?: string;
  wmplay?: string;
}

interface RawAltApiResult {
  type?: string;
  desc?: string;
  title?: string;
  cover?: string;
  thumbnail?: string;
  duration?: number | string;
  video?: string | string[] | { playAddr?: string[]; downloadAddr?: string[] };
  videoHD?: string;
  music?: string | string[] | { playUrl?: string[] };
  images?: unknown[];
  author?: {
    username?: string;
    unique_id?: string;
    nickname?: string;
  };
  statistics?: {
    likeCount?: number | string;
    commentCount?: number | string;
    playCount?: number | string;
  };
}

interface RawAltApiEnvelope {
  success?: boolean;
  result?: {
    raw?: {
      status?: string;
      result?: RawAltApiResult;
    };
  };
}

export function getApiProxyBaseUrl(): string {
  const envUrl = import.meta.env?.VITE_API_PROXY_URL;
  if (typeof envUrl !== 'string') return '';
  const trimmed = envUrl.trim().replace(/\/+$/, '');
  return isSafeMediaUrl(trimmed) ? trimmed : '';
}

function toSafeNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) return val;
  if (typeof val === 'string' && val.trim()) {
    const cleaned = val.trim().replace(/,/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

function toPositiveSize(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : undefined;
}

function pickFirstSafeUrl(value: unknown): string {
  if (typeof value === 'string') {
    return isSafeMediaUrl(value) ? value : '';
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isSafeMediaUrl(item)) return item;
    }
  }
  return '';
}

function extractVideoIdFromUrl(url: string): string {
  const match = url.match(/\/(?:video|photo)\/(\d+)/i);
  return match ? match[1] : '';
}

function buildNormalizedMedia(params: {
  rawId?: string;
  title?: string;
  authorUniqueId?: string;
  authorNickname?: string;
  cover?: string;
  duration?: number;
  likes?: number;
  comments?: number;
  plays?: number;
  hdUrl?: string;
  sdUrl?: string;
  wmUrl?: string;
  audioUrl?: string;
  hdSize?: number;
  sdSize?: number;
  images?: string[];
}): TikTokMediaData {
  const safeId = sanitizeFilename(params.rawId?.trim() || `video_${Date.now()}`);
  const hdUrl = isSafeMediaUrl(params.hdUrl) ? params.hdUrl : '';
  const sdUrl = isSafeMediaUrl(params.sdUrl) ? params.sdUrl : '';
  const wmUrl = isSafeMediaUrl(params.wmUrl) ? params.wmUrl : '';
  const audioUrl = isSafeMediaUrl(params.audioUrl) ? params.audioUrl : '';
  const coverUrl = isSafeMediaUrl(params.cover) ? params.cover : '';
  const images = (params.images ?? []).filter((item): item is string => isSafeMediaUrl(item));

  const options: DownloadOption[] = [];

  // Only show HD separately when an actual distinct HD stream exists
  if (hdUrl && hdUrl !== sdUrl) {
    options.push({
      key: 'hd',
      label: 'Video HD (Asli)',
      desc: 'Kualitas asli resolusi tertinggi, tanpa watermark',
      url: hdUrl,
      filename: `${safeId}_hd.mp4`,
      size: params.hdSize,
      badge: 'HD',
    });
    if (sdUrl) {
      options.push({
        key: 'sd',
        label: 'Video SD',
        desc: 'Tanpa watermark, kompatibel semua perangkat',
        url: sdUrl,
        filename: `${safeId}_sd.mp4`,
        size: params.sdSize,
      });
    }
  } else if (sdUrl) {
    options.push({
      key: 'sd',
      label: 'Video Tanpa Watermark',
      desc: 'Kualitas standar, tanpa watermark',
      url: sdUrl,
      filename: `${safeId}.mp4`,
      size: params.sdSize,
      badge: 'Utama',
    });
  } else if (wmUrl) {
    options.push({
      key: 'sd',
      label: 'Video SD',
      desc: 'Kualitas standar',
      url: wmUrl,
      filename: `${safeId}_sd.mp4`,
      size: params.sdSize,
    });
  }

  if (audioUrl) {
    options.push({
      key: 'audio',
      label: 'Audio MP3',
      desc: 'Ekstrak musik / suara saja',
      url: audioUrl,
      filename: `${safeId}_audio.mp3`,
    });
  }

  if (options.length === 0 && images.length === 0) {
    throw new Error('Link unduhan tidak tersedia untuk konten ini.');
  }

  const authorUniqueId = params.authorUniqueId?.trim() || params.authorNickname?.trim() || 'unknown';
  const authorNickname = params.authorNickname?.trim() || undefined;

  return {
    id: safeId,
    title: params.title?.trim() || 'Video TikTok',
    author: {
      uniqueId: authorUniqueId,
      nickname: authorNickname,
    },
    cover: coverUrl,
    duration: toSafeNumber(params.duration),
    stats: {
      likes: toSafeNumber(params.likes),
      comments: toSafeNumber(params.comments),
      plays: toSafeNumber(params.plays),
    },
    options,
    images,
  };
}

export function normalizeTikWmResponse(payload: unknown): TikTokMediaData {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Respons server tidak valid. Coba lagi.');
  }

  const envelope = payload as RawTikWmEnvelope;
  if (envelope.code !== 0 || !envelope.data || typeof envelope.data !== 'object') {
    const rawMsg = typeof envelope.msg === 'string' ? envelope.msg.toLowerCase() : '';
    if (rawMsg.includes('limit') || rawMsg.includes('frequent') || rawMsg.includes('busy')) {
      throw new Error('Server sedang padat. Tunggu beberapa detik lalu coba lagi.');
    }
    if (rawMsg.includes('private') || rawMsg.includes('not found') || rawMsg.includes('url')) {
      throw new Error('Video tidak ditemukan, privat, atau URL salah.');
    }
    throw new Error('Video tidak ditemukan atau tidak tersedia saat ini.');
  }

  const d = envelope.data;
  const rawId = d.id !== undefined && d.id !== null ? String(d.id) : '';
  const coverUrl = isSafeMediaUrl(d.cover)
    ? d.cover
    : isSafeMediaUrl(d.origin_cover)
      ? d.origin_cover
      : '';
  const images = Array.isArray(d.images)
    ? d.images.filter((item): item is string => isSafeMediaUrl(item))
    : [];

  return buildNormalizedMedia({
    rawId,
    title: typeof d.title === 'string' ? d.title : '',
    authorUniqueId: typeof d.author?.unique_id === 'string' ? d.author.unique_id : '',
    authorNickname: typeof d.author?.nickname === 'string' ? d.author.nickname : '',
    cover: coverUrl,
    duration: d.duration,
    likes: d.digg_count,
    comments: d.comment_count,
    plays: d.play_count,
    hdUrl: d.hdplay,
    sdUrl: d.play,
    wmUrl: d.wmplay,
    audioUrl: d.music,
    hdSize: toPositiveSize(d.hd_size),
    sdSize: toPositiveSize(d.size),
    images,
  });
}

export function normalizeTikWmHdRelayResponse(payload: unknown): TikTokMediaData {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Respons server tidak valid. Coba lagi.');
  }

  const d = payload as RawTikWmHdRelayEnvelope;
  if (!d.ok) {
    const rawErr = typeof d.error === 'string' ? d.error.toLowerCase() : '';
    if (rawErr.includes('limit') || rawErr.includes('429') || rawErr.includes('busy')) {
      throw new Error('Server sedang padat. Tunggu beberapa detik lalu coba lagi.');
    }
    throw new Error('Video tidak ditemukan atau tidak tersedia saat ini.');
  }

  const images = Array.isArray(d.images)
    ? d.images.filter((item): item is string => isSafeMediaUrl(item))
    : [];

  return buildNormalizedMedia({
    rawId: d.id !== undefined && d.id !== null ? String(d.id) : '',
    title: typeof d.title === 'string' ? d.title : '',
    authorUniqueId: typeof d.authorId === 'string' ? d.authorId : '',
    authorNickname: typeof d.author === 'string' ? d.author : '',
    cover: typeof d.cover === 'string' ? d.cover : '',
    duration: d.duration,
    hdUrl: d.hdplay,
    sdUrl: d.sdplay || d.play,
    wmUrl: d.wmplay,
    audioUrl: d.musicUrl,
    hdSize: toPositiveSize(d.hdSize),
    sdSize: toPositiveSize(d.size),
    images,
  });
}

export function normalizeAltApiResponse(payload: unknown, sourceUrl = ''): TikTokMediaData {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Respons server tidak valid. Coba lagi.');
  }

  const envelope = payload as RawAltApiEnvelope;
  const raw = envelope.result?.raw;
  const d = raw?.result;

  if (!envelope.success || !raw || raw.status !== 'success' || !d || typeof d !== 'object') {
    throw new Error('Video tidak ditemukan atau tidak tersedia saat ini.');
  }

  const hdUrl = pickFirstSafeUrl(d.videoHD);
  const sdUrl =
    typeof d.video === 'object' && d.video !== null && !Array.isArray(d.video)
      ? pickFirstSafeUrl(d.video.playAddr) || pickFirstSafeUrl(d.video.downloadAddr)
      : pickFirstSafeUrl(d.video);
  const audioUrl =
    typeof d.music === 'object' && d.music !== null && !Array.isArray(d.music)
      ? pickFirstSafeUrl(d.music.playUrl)
      : pickFirstSafeUrl(d.music);
  const coverUrl = pickFirstSafeUrl(d.cover) || pickFirstSafeUrl(d.thumbnail);
  const images = Array.isArray(d.images)
    ? d.images.filter((item): item is string => isSafeMediaUrl(item))
    : [];

  return buildNormalizedMedia({
    rawId: extractVideoIdFromUrl(sourceUrl),
    title: (typeof d.desc === 'string' && d.desc) || (typeof d.title === 'string' ? d.title : ''),
    authorUniqueId: d.author?.unique_id || d.author?.username || '',
    authorNickname: d.author?.nickname || '',
    cover: coverUrl,
    duration: toSafeNumber(d.duration),
    likes: toSafeNumber(d.statistics?.likeCount),
    comments: toSafeNumber(d.statistics?.commentCount),
    plays: toSafeNumber(d.statistics?.playCount),
    hdUrl,
    sdUrl,
    audioUrl,
    images,
  });
}

async function enrichFromTikTokOEmbed(
  media: TikTokMediaData,
  validUrl: string,
  outerSignal: AbortSignal
): Promise<TikTokMediaData> {
  if (media.cover && media.title !== 'Video TikTok' && media.author.uniqueId !== 'unknown') {
    return media;
  }

  const oembedController = new AbortController();
  const onOuterAbort = () => oembedController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  const oembedTimer = setTimeout(() => oembedController.abort(), OEMBED_TIMEOUT_MS);

  try {
    const res = await fetch(`${TIKTOK_OEMBED_ENDPOINT}?url=${encodeURIComponent(validUrl)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      referrerPolicy: 'no-referrer',
      signal: oembedController.signal,
    });
    if (!res.ok) return media;
    const ct = res.headers.get('content-type') || '';
    if (!ct.toLowerCase().includes('json')) return media;
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      author_unique_id?: string;
      thumbnail_url?: string;
      embed_product_id?: string;
    };

    const nextCover = media.cover || (isSafeMediaUrl(data.thumbnail_url) ? data.thumbnail_url : '');
    const nextTitle =
      media.title !== 'Video TikTok'
        ? media.title
        : typeof data.title === 'string' && data.title.trim()
          ? data.title.trim()
          : media.title;
    const nextUniqueId =
      media.author.uniqueId !== 'unknown'
        ? media.author.uniqueId
        : typeof data.author_unique_id === 'string' && data.author_unique_id.trim()
          ? data.author_unique_id.trim()
          : media.author.uniqueId;
    const nextNickname =
      media.author.nickname ||
      (typeof data.author_name === 'string' && data.author_name.trim()
        ? data.author_name.trim()
        : undefined);
    const nextId =
      !media.id.startsWith('video_')
        ? media.id
        : typeof data.embed_product_id === 'string' && data.embed_product_id.trim()
          ? sanitizeFilename(data.embed_product_id.trim())
          : media.id;

    return {
      ...media,
      id: nextId,
      title: nextTitle,
      cover: nextCover,
      author: {
        uniqueId: nextUniqueId,
        nickname: nextNickname,
      },
    };
  } catch {
    return media;
  } finally {
    clearTimeout(oembedTimer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

function getProviderChain(proxyBase: string): ApiProvider[] {
  if (proxyBase) {
    return [
      {
        id: 'proxy',
        buildUrl: (validUrl) => `${proxyBase}/api/info?url=${encodeURIComponent(validUrl)}`,
        parse: (payload) => normalizeTikWmResponse(payload),
      },
    ];
  }

  const now = Date.now();
  const providers: ApiProvider[] = [
    {
      id: 'tikwm-direct',
      buildUrl: (validUrl) => `${TIKWM_DIRECT_ENDPOINT}?url=${encodeURIComponent(validUrl)}&hd=1`,
      parse: (payload) => normalizeTikWmResponse(payload),
    },
    {
      id: 'tikwm-hd-relay',
      buildUrl: (validUrl) => `${TIKWM_HD_RELAY_ENDPOINT}?url=${encodeURIComponent(validUrl)}`,
      parse: (payload) => normalizeTikWmHdRelayResponse(payload),
    },
    {
      id: 'tikwm-relay',
      buildUrl: (validUrl) => `${TIKWM_RELAY_ENDPOINT}?url=${encodeURIComponent(validUrl)}`,
      parse: (payload) => normalizeTikWmResponse(payload),
    },
    {
      id: 'alt-ssstik',
      buildUrl: (validUrl) => `${ALT_SSSTIK_ENDPOINT}?url=${encodeURIComponent(validUrl)}`,
      parse: (payload, validUrl) => normalizeAltApiResponse(payload, validUrl),
    },
  ];

  // Put providers currently on 403 cooldown at the end (or skip if healthy ones exist)
  const active = providers.filter((p) => (providerCooldownUntil.get(p.id) ?? 0) <= now);
  return active.length > 0 ? active : providers;
}

class ProviderHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function queryProvider(
  provider: ApiProvider,
  validUrl: string,
  signal: AbortSignal
): Promise<TikTokMediaData> {
  const endpoint = provider.buildUrl(validUrl);
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    referrerPolicy: 'no-referrer',
    signal,
  });

  if (response.status === 429) {
    throw new ProviderHttpError(
      429,
      'Terlalu banyak permintaan. Tunggu beberapa detik lalu coba lagi.'
    );
  }
  if (response.status === 403) {
    providerCooldownUntil.set(provider.id, Date.now() + BLOCKED_COOLDOWN_MS);
    throw new ProviderHttpError(
      403,
      'Layanan upstream membatasi akses dari jaringan ini (HTTP 403).'
    );
  }
  if (response.status >= 500) {
    throw new ProviderHttpError(
      response.status,
      'Server sedang mengalami gangguan. Coba lagi sebentar lagi.'
    );
  }
  if (!response.ok) {
    throw new ProviderHttpError(
      response.status,
      `Gagal memuat info video (HTTP ${response.status}).`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) {
    throw new Error('Respons server tidak sesuai format. Coba lagi nanti.');
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error('Gagal membaca data dari server. Coba lagi.');
  }

  return provider.parse(json, validUrl);
}

export interface FetchVideoOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  proxyBaseUrl?: string;
}

export async function fetchTikTokMedia(
  rawUrl: string,
  opts: FetchVideoOptions = {}
): Promise<TikTokMediaData> {
  const validUrl = extractTikTokUrl(rawUrl);
  if (!validUrl) {
    throw new Error('URL tidak valid. Pastikan tautan berasal dari TikTok.');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Tidak ada koneksi internet. Periksa jaringan Anda.');
  }

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const proxyBase = opts.proxyBaseUrl !== undefined ? opts.proxyBaseUrl : getApiProxyBaseUrl();

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) {
      throw new DOMException('Request dibatalkan', 'AbortError');
    }
    opts.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const providers = getProviderChain(proxyBase);
    let lastError: Error | null = null;
    let sawRateLimit = false;
    let sawNetworkError = false;
    let sawNotFound = false;

    for (const provider of providers) {
      try {
        const media = await queryProvider(provider, validUrl, controller.signal);
        if (provider.id === 'alt-ssstik') {
          return await enrichFromTikTokOEmbed(media, validUrl, controller.signal);
        }
        return media;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (timedOut) {
            throw new Error('Permintaan terlalu lama (timeout). Periksa koneksi lalu coba lagi.');
          }
          throw err;
        }
        if (err instanceof TypeError) {
          sawNetworkError = true;
          lastError = new Error('Gagal terhubung ke server. Periksa koneksi internet Anda.');
          continue;
        }
        if (err instanceof ProviderHttpError) {
          if (err.status === 429) sawRateLimit = true;
          lastError = err;
          continue;
        }
        if (err instanceof Error) {
          if (err.message.toLowerCase().includes('tidak ditemukan')) {
            sawNotFound = true;
          }
          lastError = err;
          continue;
        }
        lastError = new Error('Terjadi kesalahan tak terduga. Coba lagi.');
      }
    }

    if (sawNotFound) {
      throw new Error('Video tidak ditemukan, privat, atau URL salah.');
    }
    if (sawRateLimit) {
      throw new Error('Terlalu banyak permintaan. Tunggu beberapa detik lalu coba lagi.');
    }
    if (sawNetworkError && !lastError) {
      throw new Error('Gagal terhubung ke server. Periksa koneksi internet Anda.');
    }
    throw lastError ?? new Error('Gagal memuat info video. Coba lagi beberapa saat lagi.');
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}
