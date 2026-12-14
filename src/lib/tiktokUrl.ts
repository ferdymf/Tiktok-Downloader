const URL_CANDIDATE_REGEX = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)*tiktok\.com\/[^\s<>"'`]+/i;
const TRAILING_PUNCTUATION = /[.,;:!?)}\]"']+$/;

/**
 * Extracts and strictly validates a TikTok URL from raw input or share text
 * (e.g. "Cek video ini! https://vt.tiktok.com/ZSFxxxx/").
 * Returns normalized HTTPS URL string or null if invalid.
 */
export function extractTikTokUrl(rawInput: string): string | null {
  if (!rawInput || typeof rawInput !== 'string') return null;

  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // First try parsing the entire trimmed string as a URL if it has no whitespace
  const candidate = /\s/.test(trimmed)
    ? trimmed.match(URL_CANDIDATE_REGEX)?.[0]
    : trimmed;

  if (!candidate) return null;

  const cleaned = candidate.replace(TRAILING_PUNCTUATION, '');
  const withProtocol = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    const isTikTokHost = host === 'tiktok.com' || host.endsWith('.tiktok.com');
    if (!isTikTokHost) {
      return null;
    }

    // Must have a meaningful path (not bare https://tiktok.com/)
    const path = parsed.pathname.replace(/\/+$/, '');
    if (path.length <= 1) {
      return null;
    }

    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidTikTokUrl(rawInput: string): boolean {
  return extractTikTokUrl(rawInput) !== null;
}

/**
 * Validates media URLs returned by third-party APIs before binding to href/src.
 * Prevents javascript:, data:, vbscript:, or credential-bearing URL injection.
 */
export function isSafeMediaUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;

  // Reject protocol-relative URLs
  if (trimmed.startsWith('//')) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Reads TikTok URL passed via PWA Web Share Target query params (?url=...&text=...&title=...).
 */
export function getSharedUrlFromSearch(search: string): string | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const candidates = [params.get('url'), params.get('text'), params.get('title')];
    for (const c of candidates) {
      if (!c) continue;
      const extracted = extractTikTokUrl(c);
      if (extracted) return extracted;
    }
    return null;
  } catch {
    return null;
  }
}
