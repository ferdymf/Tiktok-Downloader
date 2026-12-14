import { sanitizeFilename } from './format';
import { isSafeMediaUrl } from './tiktokUrl';

export type DownloadResultMode = 'blob' | 'proxy' | 'direct';

export interface DownloadParams {
  url: string;
  filename: string;
  proxyBaseUrl?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number | null) => void;
}

export function buildProxyDownloadUrl(
  mediaUrl: string,
  filename: string,
  proxyBaseUrl?: string
): string | null {
  if (!proxyBaseUrl || !isSafeMediaUrl(proxyBaseUrl) || !isSafeMediaUrl(mediaUrl)) {
    return null;
  }
  const base = proxyBaseUrl.replace(/\/+$/, '');
  const safeName = sanitizeFilename(filename);
  return `${base}/api/download?url=${encodeURIComponent(mediaUrl)}&filename=${encodeURIComponent(safeName)}`;
}

function triggerAnchorDownload(href: string, filename: string, newTab: boolean): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.rel = 'noopener noreferrer';
  if (newTab) {
    anchor.target = '_blank';
  } else {
    anchor.download = filename;
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Downloads media cleanly:
 * 1. If a Cloudflare Worker proxy is configured, streams via proxy with Content-Disposition: attachment.
 * 2. Otherwise attempts CORS fetch -> ReadableStream (with real progress) -> Blob -> local download.
 * 3. If CDN blocks CORS, honestly opens the validated HTTPS link in a new tab and returns mode='direct'.
 */
export async function downloadMediaFile(
  params: DownloadParams
): Promise<{ mode: DownloadResultMode }> {
  const { url, filename, proxyBaseUrl, signal, onProgress } = params;

  if (!isSafeMediaUrl(url)) {
    throw new Error('Tautan unduhan tidak aman atau tidak valid.');
  }

  const safeName = sanitizeFilename(filename);

  // Mode 1: Proxy streaming with native Content-Disposition: attachment
  const proxyDownloadUrl = buildProxyDownloadUrl(url, safeName, proxyBaseUrl);
  if (proxyDownloadUrl) {
    triggerAnchorDownload(proxyDownloadUrl, safeName, false);
    return { mode: 'proxy' };
  }

  // Mode 2: Client-side CORS Blob download with real progress
  try {
    onProgress?.(null);
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const totalHeader = res.headers.get('content-length');
    const totalBytes = totalHeader ? Number.parseInt(totalHeader, 10) : 0;

    let blob: Blob;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks: BlobPart[] = [];
      let loaded = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          if (totalBytes > 0) {
            onProgress?.(Math.min(100, Math.round((loaded / totalBytes) * 100)));
          }
        }
      }

      const contentType = res.headers.get('content-type') || 'application/octet-stream';
      blob = new Blob(chunks, { type: contentType });
    } else {
      blob = await res.blob();
    }

    const blobUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(blobUrl, safeName, false);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    onProgress?.(100);
    return { mode: 'blob' };
  } catch (err) {
    // Re-throw intentional user cancellation
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }

    // Mode 3: Honest fallback to validated direct link when CDN denies CORS
    triggerAnchorDownload(url, safeName, true);
    return { mode: 'direct' };
  }
}
