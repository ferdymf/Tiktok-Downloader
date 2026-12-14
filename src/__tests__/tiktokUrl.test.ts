import { describe, expect, it } from 'vitest';
import {
  extractTikTokUrl,
  getSharedUrlFromSearch,
  isSafeMediaUrl,
  isValidTikTokUrl,
} from '../lib/tiktokUrl';

describe('extractTikTokUrl & isValidTikTokUrl', () => {
  it('accepts standard, mobile, short, and uppercase TikTok URLs', () => {
    expect(extractTikTokUrl('https://www.tiktok.com/@user/video/7123456789')).toBe(
      'https://www.tiktok.com/@user/video/7123456789'
    );
    expect(extractTikTokUrl('https://vt.tiktok.com/ZSF123abc/')).toBe(
      'https://vt.tiktok.com/ZSF123abc/'
    );
    expect(extractTikTokUrl('https://vm.tiktok.com/ZM8xyz/')).toBe(
      'https://vm.tiktok.com/ZM8xyz/'
    );
    expect(extractTikTokUrl('https://m.tiktok.com/v/7123456789.html')).toBe(
      'https://m.tiktok.com/v/7123456789.html'
    );
    expect(extractTikTokUrl('HTTPS://VT.TIKTOK.COM/ZSFupper/')).toBe(
      'https://vt.tiktok.com/ZSFupper/'
    );
    expect(extractTikTokUrl('vt.tiktok.com/ZSFnoprotocol')).toBe(
      'https://vt.tiktok.com/ZSFnoprotocol'
    );
  });

  it('extracts URL embedded in TikTok share text with trailing punctuation', () => {
    const shareText = 'Lihat video keren ini! https://vt.tiktok.com/ZSFabc123/. Keren banget';
    expect(extractTikTokUrl(shareText)).toBe('https://vt.tiktok.com/ZSFabc123/');
  });

  it('rejects spoofed hosts, non-TikTok URLs, bare root, and unsafe schemes', () => {
    expect(isValidTikTokUrl('https://evil.com/?q=tiktok.com/video/1')).toBe(false);
    expect(isValidTikTokUrl('https://not-tiktok.com/@u/video/1')).toBe(false);
    expect(isValidTikTokUrl('https://tiktok.com.evil.com/video/1')).toBe(false);
    expect(isValidTikTokUrl('javascript:alert("tiktok.com/1")')).toBe(false);
    expect(isValidTikTokUrl('https://user:pass@www.tiktok.com/@u/video/1')).toBe(false);
    expect(isValidTikTokUrl('https://www.tiktok.com/')).toBe(false);
    expect(isValidTikTokUrl('')).toBe(false);
  });
});

describe('isSafeMediaUrl', () => {
  it('accepts valid HTTPS media URLs and rejects unsafe protocols', () => {
    expect(isSafeMediaUrl('https://v16m.tiktokcdn.com/video.mp4')).toBe(true);
    expect(isSafeMediaUrl('http://v16m.tiktokcdn.com/video.mp4')).toBe(false);
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeMediaUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeMediaUrl('//evil.com/video.mp4')).toBe(false);
    expect(isSafeMediaUrl('https://user:pass@cdn.example.com/a.mp4')).toBe(false);
    expect(isSafeMediaUrl(null)).toBe(false);
  });
});

describe('getSharedUrlFromSearch', () => {
  it('extracts TikTok URL from Web Share Target query params', () => {
    expect(
      getSharedUrlFromSearch('?text=Cek+nih+https%3A%2F%2Fvt.tiktok.com%2FZSFshare%2F')
    ).toBe('https://vt.tiktok.com/ZSFshare/');
    expect(
      getSharedUrlFromSearch('?url=https%3A%2F%2Fwww.tiktok.com%2F%40abc%2Fvideo%2F123')
    ).toBe('https://www.tiktok.com/@abc/video/123');
    expect(getSharedUrlFromSearch('?text=tidak+ada+link')).toBeNull();
  });
});
