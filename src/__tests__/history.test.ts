import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HistoryItem } from '../types';
import {
  persistHistoryStorage,
  readHistoryStorage,
  upsertHistoryItems,
} from '../hooks/useHistory';

const SAMPLE_A: HistoryItem = {
  id: 'vid-1',
  url: 'https://vt.tiktok.com/ZSFaaa/',
  title: 'Video A',
  thumbnail: 'https://cdn.example.com/a.jpg',
  author: 'alice',
  timestamp: 1000,
};

const SAMPLE_B: HistoryItem = {
  id: 'vid-2',
  url: 'https://vt.tiktok.com/ZSFbbb/',
  title: 'Video B',
  thumbnail: 'https://cdn.example.com/b.jpg',
  author: 'bob',
  timestamp: 2000,
};

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('history deduplication & storage', () => {
  it('deduplicates strictly by id even when timestamp changes', () => {
    const first = upsertHistoryItems([SAMPLE_B, SAMPLE_A], {
      ...SAMPLE_A,
      timestamp: 9999,
    });

    expect(first).toHaveLength(2);
    expect(first[0].id).toBe('vid-1');
    expect(first[0].timestamp).toBe(9999);
    expect(first[1].id).toBe('vid-2');
  });

  it('enforces max item cap', () => {
    const items = Array.from({ length: 12 }, (_, idx) => ({
      ...SAMPLE_A,
      id: `vid-${idx}`,
      timestamp: idx,
    }));

    let acc: HistoryItem[] = [];
    for (const item of items) {
      acc = upsertHistoryItems(acc, item, 10);
    }

    expect(acc).toHaveLength(10);
    expect(acc[0].id).toBe('vid-11');
  });

  it('cleans legacy duplicate IDs, malformed entries, and unsafe thumbnail URLs on read', () => {
    window.localStorage.setItem(
      'test_history',
      JSON.stringify([
        SAMPLE_A,
        { ...SAMPLE_A, timestamp: 5000 }, // legacy duplicate
        { id: 'bad', url: 'https://evil.com/x', title: 'Bad', thumbnail: '', author: 'x', timestamp: 1 },
        { ...SAMPLE_B, thumbnail: 'javascript:alert(1)' },
        SAMPLE_B,
      ])
    );

    const items = readHistoryStorage('test_history');
    expect(items.map((x) => x.id)).toEqual(['vid-1', 'vid-2']);
  });

  it('recovers gracefully from corrupted JSON and QuotaExceededError', () => {
    window.localStorage.setItem('broken_key', '{not-json');
    expect(readHistoryStorage('broken_key')).toEqual([]);

    const setSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementationOnce(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      })
      .mockImplementationOnce(() => undefined);

    expect(() => persistHistoryStorage('quota_key', [SAMPLE_A, SAMPLE_B])).not.toThrow();
    expect(setSpy).toHaveBeenCalledTimes(2);
  });
});
