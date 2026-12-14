import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTikTokMedia, normalizeTikWmResponse } from '../lib/api';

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

describe('fetchTikTokMedia', () => {
  it('rejects non-JSON HTML responses without leaking raw SyntaxError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html><body>Cloudflare 502</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      })
    );

    await expect(
      fetchTikTokMedia('https://vt.tiktok.com/ZSFtest/')
    ).rejects.toThrow(/format/i);
  });

  it('maps HTTP 429 rate-limit cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Too Many Requests', { status: 429 })
    );

    await expect(
      fetchTikTokMedia('https://vt.tiktok.com/ZSFtest/')
    ).rejects.toThrow(/terlalu banyak/i);
  });

  it('aborts cleanly on timeout', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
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
  });
});
