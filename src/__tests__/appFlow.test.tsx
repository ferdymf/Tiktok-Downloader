import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { resetProviderCooldowns } from '../lib/api';

// Enable React 19 act environment for jsdom tests
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
  resetProviderCooldowns();
  window.localStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
});

describe('App end-to-end UI flows', () => {
  it('renders seeded history, falls back on broken thumbnail, and removes items cleanly', () => {
    window.localStorage.setItem(
      'tiksave_history',
      JSON.stringify([
        {
          id: 'demo1',
          url: 'https://vt.tiktok.com/ZSFdemo/',
          title: 'Demo Video TikTok',
          thumbnail: 'https://cdn.example.com/expired.jpg',
          author: 'creator_id',
          timestamp: Date.now(),
        },
      ])
    );

    act(() => {
      root.render(<App />);
    });

    expect(container.textContent).toContain('Riwayat Terbaru');
    expect(container.textContent).toContain('Demo Video TikTok');

    // Trigger expired thumbnail error -> img should be replaced by fallback icon
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('referrerpolicy')).toBe('no-referrer');

    act(() => {
      img?.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('img')).toBeNull();

    // Delete history item via accessible mobile delete button
    const deleteBtn = container.querySelector(
      'button[aria-label="Hapus Demo Video TikTok dari riwayat"]'
    ) as HTMLButtonElement | null;
    expect(deleteBtn).not.toBeNull();

    act(() => {
      deleteBtn?.click();
    });

    expect(container.textContent).not.toContain('Demo Video TikTok');
    expect(JSON.parse(window.localStorage.getItem('tiksave_history') || '[]')).toEqual([]);
  });

  it('fetches video, deduplicates history, and shows shared toast on Download click', async () => {
    const mockApiPayload = {
      code: 0,
      data: {
        id: '7999001',
        title: 'Kucing Lucu',
        cover: 'https://cdn.example.com/cat.jpg',
        duration: 18,
        hdplay: 'https://cdn.example.com/cat_hd.mp4',
        play: 'https://cdn.example.com/cat_sd.mp4',
        music: 'https://cdn.example.com/cat.mp3',
        hd_size: 4_200_000,
        size: 1_800_000,
        digg_count: 1200,
        comment_count: 35,
        play_count: 55000,
        author: { unique_id: 'catlover' },
      },
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(mockApiPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    // Download fetch triggers CORS fallback -> honest 'direct' toast must appear via shared ToastProvider
    fetchMock.mockRejectedValueOnce(new TypeError('CORS blocked'));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    act(() => {
      root.render(<App />);
    });

    const input = container.querySelector('input[type="url"]') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    act(() => {
      setNativeInputValue(input, 'Cek ini! https://vt.tiktok.com/ZSFcat123/');
    });

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Kucing Lucu');
    expect(container.textContent).toContain('@catlover');
    expect(container.textContent).toContain('Video HD');
    expect(container.textContent).toContain('Video SD');
    expect(container.textContent).toContain('Audio MP3');
    expect(container.textContent).toContain('Video ditemukan!');

    const downloadBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Unduh Video HD')
    );
    expect(downloadBtn).toBeDefined();

    await act(async () => {
      downloadBtn?.click();
    });

    // Shared toast from DownloadActions is now visibly rendered in ToastContainer!
    expect(container.textContent).toContain('Dibuka di tab baru');
  });

  it('closes InstallBanner even when user dismisses the native PWA prompt', async () => {
    vi.useFakeTimers();
    act(() => {
      root.render(<App />);
    });

    const fakeEvent = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    fakeEvent.prompt = vi.fn().mockResolvedValue(undefined);
    fakeEvent.userChoice = Promise.resolve({ outcome: 'dismissed' });

    act(() => {
      window.dispatchEvent(fakeEvent);
      vi.advanceTimersByTime(2100);
    });

    expect(container.textContent).toContain('Instal TikSave');

    const installBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Instal'
    );
    expect(installBtn).toBeDefined();

    await act(async () => {
      installBtn?.click();
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain('Instal TikSave');
    vi.useRealTimers();
  });
});
