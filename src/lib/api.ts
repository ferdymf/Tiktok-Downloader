import type { DownloadOption, TikTokMediaData } from '../types';
import { sanitizeFilename } from './format';
import { extractTikTokUrl, isSafeMediaUrl } from './tiktokUrl';

const DEFAULT_API_ENDPOINT = 'https://www.tikwm.com/api/';
const DEFAULT_TIMEOUT_MS = 15_000;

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

export function getApiProxyBaseUrl(): string {
  const envUrl = import.meta.env?.VITE_API_PROXY_URL;
  if (typeof envUrl !== 'string') return '';
  const trimmed = envUrl.trim().replace(/\/+$/, '');
  return isSafeMediaUrl(trimmed) ? trimmed : '';
}

function toSafeNumber(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
}

function toPositiveSize(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : undefined;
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
  const rawId = d.id !== undefined && d.id !== null ? String(d.id).trim() : '';
  const safeId = sanitizeFilename(rawId || `video_${Date.now()}`);

  const hdUrl = isSafeMediaUrl(d.hdplay) ? d.hdplay : '';
  const sdUrl = isSafeMediaUrl(d.play) ? d.play : '';
  const wmUrl = isSafeMediaUrl(d.wmplay) ? d.wmplay : '';
  const audioUrl = isSafeMediaUrl(d.music) ? d.music : '';
  const coverUrl = isSafeMediaUrl(d.cover)
    ? d.cover
    : isSafeMediaUrl(d.origin_cover)
      ? d.origin_cover
      : '';

  const images = Array.isArray(d.images)
    ? d.images.filter((item): item is string => isSafeMediaUrl(item))
    : [];

  const options: DownloadOption[] = [];

  // Only show HD separately when an actual distinct HD stream exists
  if (hdUrl && hdUrl !== sdUrl) {
    options.push({
      key: 'hd',
      label: 'Video HD',
      desc: 'Kualitas terbaik, tanpa watermark',
      url: hdUrl,
      filename: `${safeId}_hd.mp4`,
      size: toPositiveSize(d.hd_size),
      badge: 'Terbaik',
    });
    if (sdUrl) {
      options.push({
        key: 'sd',
        label: 'Video SD',
        desc: 'Ukuran lebih hemat, tanpa watermark',
        url: sdUrl,
        filename: `${safeId}_sd.mp4`,
        size: toPositiveSize(d.size),
      });
    }
  } else if (sdUrl) {
    options.push({
      key: 'sd',
      label: 'Video Tanpa Watermark',
      desc: 'Kualitas standar, tanpa watermark',
      url: sdUrl,
      filename: `${safeId}.mp4`,
      size: toPositiveSize(d.size),
      badge: 'Utama',
    });
  } else if (wmUrl) {
    options.push({
      key: 'sd',
      label: 'Video SD',
      desc: 'Kualitas standar',
      url: wmUrl,
      filename: `${safeId}_sd.mp4`,
      size: toPositiveSize(d.size),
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

  const authorUniqueId =
    typeof d.author?.unique_id === 'string' && d.author.unique_id.trim()
      ? d.author.unique_id.trim()
      : 'unknown';

  const authorNickname =
    typeof d.author?.nickname === 'string' && d.author.nickname.trim()
      ? d.author.nickname.trim()
      : undefined;

  return {
    id: safeId,
    title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : 'Video TikTok',
    author: {
      uniqueId: authorUniqueId,
      nickname: authorNickname,
    },
    cover: coverUrl,
    duration: toSafeNumber(d.duration),
    stats: {
      likes: toSafeNumber(d.digg_count),
      comments: toSafeNumber(d.comment_count),
      plays: toSafeNumber(d.play_count),
    },
    options,
    images,
  };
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
    const endpoint = proxyBase
      ? `${proxyBase}/api/info?url=${encodeURIComponent(validUrl)}`
      : `${DEFAULT_API_ENDPOINT}?url=${encodeURIComponent(validUrl)}&hd=1`;

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new Error('Terlalu banyak permintaan. Tunggu beberapa detik lalu coba lagi.');
    }
    if (response.status >= 500) {
      throw new Error('Server sedang mengalami gangguan. Coba lagi sebentar lagi.');
    }
    if (!response.ok) {
      throw new Error(`Gagal memuat info video (HTTP ${response.status}).`);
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

    return normalizeTikWmResponse(json);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (timedOut) {
        throw new Error('Permintaan terlalu lama (timeout). Periksa koneksi lalu coba lagi.');
      }
      throw err;
    }
    if (err instanceof TypeError) {
      throw new Error('Gagal terhubung ke server. Periksa koneksi internet Anda.');
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Terjadi kesalahan tak terduga. Coba lagi.');
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}
