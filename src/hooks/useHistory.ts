import { useCallback, useState } from 'react';
import type { HistoryItem } from '../types';
import { isSafeMediaUrl, isValidTikTokUrl } from '../lib/tiktokUrl';

export const HISTORY_STORAGE_KEY = 'tiksave_history';
const DEFAULT_MAX_ITEMS = 10;

function isValidHistoryItem(raw: unknown): raw is HistoryItem {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.length > 0 &&
    typeof obj.url === 'string' &&
    isValidTikTokUrl(obj.url) &&
    typeof obj.title === 'string' &&
    typeof obj.author === 'string' &&
    typeof obj.timestamp === 'number' &&
    Number.isFinite(obj.timestamp) &&
    (obj.thumbnail === '' || isSafeMediaUrl(obj.thumbnail))
  );
}

export function readHistoryStorage(key: string, maxItems = DEFAULT_MAX_ITEMS): HistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Deduplicate by id while preserving order (fixes legacy duplicate entries)
    const seen = new Set<string>();
    const clean: HistoryItem[] = [];
    for (const entry of parsed) {
      if (!isValidHistoryItem(entry)) continue;
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      clean.push(entry);
      if (clean.length >= maxItems) break;
    }
    return clean;
  } catch {
    return [];
  }
}

export function persistHistoryStorage(key: string, items: HistoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Handle QuotaExceededError gracefully by trimming older entries
    try {
      const trimmed = items.slice(0, Math.max(1, Math.floor(items.length / 2)));
      window.localStorage.setItem(key, JSON.stringify(trimmed));
    } catch {
      // Storage unavailable (private mode / blocked); continue in-memory
    }
  }
}

export function upsertHistoryItems(
  prev: HistoryItem[],
  nextItem: HistoryItem,
  maxItems = DEFAULT_MAX_ITEMS
): HistoryItem[] {
  const withoutDuplicate = prev.filter((entry) => entry.id !== nextItem.id);
  return [nextItem, ...withoutDuplicate].slice(0, maxItems);
}

export function useHistory(key = HISTORY_STORAGE_KEY, maxItems = DEFAULT_MAX_ITEMS) {
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    readHistoryStorage(key, maxItems)
  );

  const addToHistory = useCallback(
    (item: HistoryItem) => {
      setHistory((prev) => {
        const next = upsertHistoryItems(prev, item, maxItems);
        persistHistoryStorage(key, next);
        return next;
      });
    },
    [key, maxItems]
  );

  const removeFromHistory = useCallback(
    (id: string) => {
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persistHistoryStorage(key, next);
        return next;
      });
    },
    [key]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    persistHistoryStorage(key, []);
  }, [key]);

  return {
    history,
    addToHistory,
    removeFromHistory,
    clearHistory,
  };
}
