import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchTikTokMedia,
  normalizeAltApiResponse,
  normalizeTikWmResponse,
  resetProviderCooldowns,
} from '../lib/api';

beforeEach(() => {
  resetProviderCooldowns();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('normalizeTikWmResponse', () => {
  it('returns distinct HD, SD, and MP3 options with file sizes', () => {
    const res = normalizeTikWmResponse({
      code: 0,
      data: {
        id: '712345',
        title: 'Demo Video',
        cover: 'https://cdn.example.com/cover.jpg',
        duration: 21.8,
        hdplay: 'https://cdn.example.com/hd.mp4',
        play: 'https://cdn.example.com/sd.mp4',
        music: 'https://cdn.example.com/audio.mp3',
        hd_size: 8_500_000,
        size: 3_200_000,
        digg_count: 1500,
        comment_count: 42,
        play_count: 90000,
        author: { unique_id: 'creator1', nickname: 'Creator One' },
      },
    });

    expect(res.id).toBe('712345');
    expect(res.options.map((o) => o.key)).toEqual(['hd', 'sd', 'audio']);
    expect(res.options[0].size).toBe(8_500_000);
    expect(res.options[1].size).toBe(3_200_000);
    expect(res.author.uniqueId).toBe('creator1');
  });

  it('does not create a duplicate fake HD option when hdplay is missing or equals play', () => {
    const res = normalizeTikWmResponse({
      code: 0,
      data: {
        id: '712346',
        play: 'https://cdn.example.com/same.mp4',
        hdplay: 'https://cdn.example.com/same.mp4',
        music: 'https://cdn.example.com/audio.mp3',
      },
    });

    expect(res.options.map((o) => o.key)).toEqual(['sd', 'audio']);
  });

  it('supports TikTok photo slideshow posts and filters unsafe URLs', () => {
    const res = normalizeTikWmResponse({
      code: 0,
      data: {
        id: '712347',
        title: 'Photo Set',
        images: [
          'https://cdn.example.com/1.jpg',
          'javascript:alert(1)',
          'http://insecure.example.com/2.jpg',
          'https://cdn.example.com/3.jpg',
        ],
        music: 'https://cdn.example.com/audio.mp3',
      },
    });

    expect(res.images).toEqual([
      'https://cdn.example.com/1.jpg',
      'https://cdn.example.com/3.jpg',
    ]);
    expect(res.options.map((o) => o.key)).toEqual(['audio']);
  });

  it('throws friendly Indonesian error for rate-limited or invalid responses', () => {
    expect(() =>
      normalizeTikWmResponse({ code: -1, msg: 'Free Api Limit: 1 request/second' })
    ).toThrow(/padat/i);
    expect(() => normalizeTikWmResponse({ code: -1, msg: 'Url parsing is failed' })).toThrow(
      /tidak ditemukan/i
    );
  });
});

describe('normalizeAltApiResponse', () => {
  it('parses fallback SSSTik-style JSON payloads and extracts video ID from source URL', () => {
    const res = normalizeAltApiResponse(
      {
        success: true,
        result: {
          raw: {
            status: 'success',
            result: {
              type: 'video',
              desc: 'Fallback video caption',
              author: { nickname: 'Scout & Friends' },
              video: 'https://tikcdn.io/ssstik/6718335390845095173?st=abc',
              music: 'https://tikcdn.io/ssstik/m/abc',
            },
          },
        },
      },
      'https://www.tiktok.com/@scout2015/video/6718335390845095173'
    );

    expect(res.id).toBe('6718335390845095173');
    expect(res.title).toBe('Fallback video caption');
    expect(res.author.nickname).toBe('Scout & Friends');
    expect(res.options.map((o) => o.key)).toEqual(['sd', 'audio']);
  });

  it('rejects empty fallback responses with no downloadable media', () => {
    expect(() =>
      normalizeAltApiResponse({
        success: true,
        result: { raw: { status: 'success', result: { type: 'video', video: '' } } },
      })
    ).toThrow(/tidak tersedia/i);
  });
});

describe('fetchTikTokMedia', () => {
  it('automatically falls back to relay when primary TikWM returns HTTP 403 and cools down primary', async () => {
    const relayPayload = {
      code: 0,
      data: {
        id: '6718335390845095173',
        title: 'Recovered via Relay',
        cover: 'https://cdn.example.com/cover.jpg',
        play: 'https://cdn.example.com/video.mp4',
        music: 'https://cdn.example.com/audio.mp3',
        author: { unique_id: 'scout2015' },
      },
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch');
    // Call 1: direct TikWM returns 403 -> automatically falls back to relay
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 403 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(relayPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const first = await fetchTikTokMedia(
      'https://www.tiktok.com/@scout2015/video/6718335390845095173'
    );
    expect(first.title).toBe('Recovered via Relay');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('www.tikwm.com/api/');
    expect(String(fetchMock.mock.calls[1][0])).toContain('tiktok-api-downloader-meki.vercel.app');

    // Call 2: primary is on 403 cooldown -> skips directly to relay on first request
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(relayPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const second = await fetchTikTokMedia(
      'https://www.tiktok.com/@scout2015/video/6718335390845095173'
    );
    expect(second.id).toBe('6718335390845095173');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toContain('tiktok-api-downloader-meki.vercel.app');
  });

  it('falls back to independent SSSTik provider + oEmbed enrichment when both TikWM endpoints fail', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 403 }))
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            result: {
              raw: {
                status: 'success',
                result: {
                  type: 'video',
                  desc: '',
                  author: { nickname: 'Scout' },
                  video: 'https://tikcdn.io/ssstik/6718335390845095173?st=ok',
                  music: 'https://tikcdn.io/ssstik/m/ok',
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: 'Enriched Title from oEmbed',
            author_unique_id: 'scout2015',
            thumbnail_url: 'https://p16.tiktokcdn.com/thumb.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const media = await fetchTikTokMedia(
      'https://www.tiktok.com/@scout2015/video/6718335390845095173'
    );
    expect(media.title).toBe('Enriched Title from oEmbed');
    expect(media.cover).toBe('https://p16.tiktokcdn.com/thumb.jpg');
    expect(media.options.map((o) => o.key)).toEqual(['sd', 'audio']);
  });

  it('rejects non-JSON HTML responses without leaking raw SyntaxError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html><body>Cloudflare 502</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })
    );

    await expect(
      fetchTikTokMedia('https://vt.tiktok.com/ZSFtest/', {
        proxyBaseUrl: 'https://proxy.example.com',
      })
    ).rejects.toThrow(/format/i);
  });

  it('maps HTTP 429 rate-limit cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Too Many Requests', { status: 429 })
    );

    await expect(
      fetchTikTokMedia('https://vt.tiktok.com/ZSFtest/')
    ).rejects.toThrow(/terlalu banyak/i);
  });

  it('aborts cleanly on timeout without retrying further providers', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );

    await expect(
      fetchTikTokMedia('https://vt.tiktok.com/ZSFtest/', { timeoutMs: 25 })
    ).rejects.toThrow(/timeout/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
