import { useCallback, useEffect, useRef, useState } from 'react';
import type { FetchState, TikTokMediaData } from '../types';
import { fetchTikTokMedia } from '../lib/api';

export function useTikTokVideo() {
  const [videoData, setVideoData] = useState<TikTokMediaData | null>(null);
  const [state, setState] = useState<FetchState>('idle');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const abortActive = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => abortActive, [abortActive]);

  const fetchVideo = useCallback(
    async (url: string): Promise<TikTokMediaData | null> => {
      abortActive();

      const controller = new AbortController();
      abortRef.current = controller;

      setError(null);
      setState('loading');

      try {
        const data = await fetchTikTokMedia(url, { signal: controller.signal });
        if (controller.signal.aborted) return null;

        setVideoData(data);
        setState('success');
        return data;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return null;
        }
        if (controller.signal.aborted) return null;

        const message =
          err instanceof Error ? err.message : 'Terjadi kesalahan. Silakan coba lagi.';
        setError(message);
        setState('error');
        setVideoData(null);
        return null;
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [abortActive]
  );

  const clearData = useCallback(() => {
    abortActive();
    setVideoData(null);
    setError(null);
    setState('idle');
  }, [abortActive]);

  return {
    videoData,
    state,
    error,
    fetchVideo,
    clearData,
  };
}
