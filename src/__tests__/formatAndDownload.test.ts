import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatBytes, formatCount, formatDuration, sanitizeFilename } from '../lib/format';
import { buildProxyDownloadUrl, downloadMediaFile } from '../lib/download';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('format helpers', () => {
  it('formats counts, durations (including floats & hours), bytes, and filenames', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(950)).toBe('950');
    expect(formatCount(1500)).toBe('1.5K');
    expect(formatCount(2_000_000)).toBe('2M');

    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(15.8)).toBe('0:15');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3665)).toBe('1:01:05');

    expect(formatBytes(0)).toBe('');
    expect(formatBytes(512 * 1024)).toBe('512 KB');
    expect(formatBytes(4.5 * 1024 * 1024)).toBe('4.5 MB');

    expect(sanitizeFilename('../../../etc/passwd')).toBe('etc_passwd');
  });
});

describe('downloadMediaFile & buildProxyDownloadUrl', () => {
  it('builds safe proxy download URL and rejects unsafe media URLs', () => {
    expect(
      buildProxyDownloadUrl(
        'https://cdn.example.com/v.mp4',
        'video.mp4',
        'https://proxy.workers.dev/'
      )
    ).toBe(
      'https://proxy.workers.dev/api/download?url=https%3A%2F%2Fcdn.example.com%2Fv.mp4&filename=video.mp4'
    );
    expect(
      buildProxyDownloadUrl('javascript:alert(1)', 'a.mp4', 'https://proxy.workers.dev')
    ).toBeNull();
  });

  it('rejects unsafe download URLs', async () => {
    await expect(
      downloadMediaFile({ url: 'javascript:alert(1)', filename: 'x.mp4' })
    ).rejects.toThrow(/tidak aman/i);
  });

  it('falls back honestly to direct mode when CORS fetch throws', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const res = await downloadMediaFile({
      url: 'https://cdn.example.com/v.mp4',
      filename: 'v.mp4',
    });

    expect(res.mode).toBe('direct');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
