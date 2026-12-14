import { useCallback, useEffect, useMemo, useState } from 'react';
import type { QualityKey } from './types';
import { getSharedUrlFromSearch } from './lib/tiktokUrl';
import { useHistory } from './hooks/useHistory';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import { useServiceWorker } from './hooks/useServiceWorker';
import { useTikTokVideo } from './hooks/useTikTokVideo';
import { ToastProvider, useToast } from './hooks/useToast';
import { DownloadActions } from './components/DownloadActions';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryList } from './components/HistoryList';
import { InstallBanner } from './components/InstallBanner';
import { LoadingState } from './components/LoadingState';
import { OfflineBanner } from './components/OfflineBanner';
import { PullToRefreshIndicator } from './components/PullToRefreshIndicator';
import { QualitySelector } from './components/QualitySelector';
import { ToastContainer } from './components/ToastContainer';
import { UpdateBanner } from './components/UpdateBanner';
import { UrlForm } from './components/UrlForm';
import { VideoPreview } from './components/VideoPreview';

function TikSaveApp() {
  const [urlInput, setUrlInput] = useState('');
  const [selectedKey, setSelectedKey] = useState<QualityKey>('hd');

  const isOnline = useOnlineStatus();
  const ptr = usePullToRefresh();
  const { updateAvailable, applyUpdate, dismissUpdate } = useServiceWorker();
  const { videoData, state, error, fetchVideo, clearData } = useTikTokVideo();
  const { history, addToHistory, removeFromHistory, clearHistory } = useHistory();
  const { success, info } = useToast();

  const runFetch = useCallback(
    async (validUrl: string) => {
      setUrlInput(validUrl);
      const data = await fetchVideo(validUrl);
      if (!data) return;

      if (data.options.length > 0) {
        setSelectedKey(data.options[0].key);
      }

      addToHistory({
        id: data.id,
        url: validUrl,
        title: data.title,
        thumbnail: data.cover,
        author: data.author.uniqueId,
        timestamp: Date.now(),
      });

      success(
        data.images.length > 0 ? 'Slideshow ditemukan!' : 'Video ditemukan!',
        'Pilih kualitas atau foto lalu tekan Unduh.'
      );
    },
    [fetchVideo, addToHistory, success]
  );

  // Support Android PWA Web Share Target (?url=...&text=...)
  useEffect(() => {
    const sharedUrl = getSharedUrlFromSearch(window.location.search);
    if (!sharedUrl) return;

    // Clean query params so page refresh won't re-trigger old share intent
    try {
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState(null, '', cleanUrl);
    } catch {
      // Ignore history API restrictions
    }

    void runFetch(sharedUrl);
  }, [runFetch]);

  // Smooth scroll to #recent when launched from PWA shortcut
  useEffect(() => {
    if (window.location.hash === '#recent') {
      const el = document.getElementById('recent');
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const selectedOption = useMemo(() => {
    if (!videoData || videoData.options.length === 0) return null;
    return (
      videoData.options.find((opt) => opt.key === selectedKey) ?? videoData.options[0]
    );
  }, [videoData, selectedKey]);

  const handleClearHistory = useCallback(() => {
    clearHistory();
    info('Riwayat dibersihkan');
  }, [clearHistory, info]);

  return (
    <div className="min-h-dvh bg-black text-[#f2f2fa] app-shell">
      <OfflineBanner offline={!isOnline} />
      <PullToRefreshIndicator {...ptr} />

      <main className="relative z-10 w-full max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Header />

        <UrlForm
          value={urlInput}
          onChange={setUrlInput}
          onSubmit={runFetch}
          state={state}
          error={error}
        />

        {state === 'loading' && <LoadingState onCancel={clearData} />}

        {videoData && state === 'success' && (
          <section
            aria-label="Hasil media TikTok"
            className="surface-card rounded-2xl overflow-hidden animate-fade-in"
          >
            <VideoPreview data={videoData} />
            <div className="h-px bg-white/10 mx-4" />
            <QualitySelector
              options={videoData.options}
              selectedKey={selectedOption?.key ?? 'sd'}
              onSelect={setSelectedKey}
            />
            <DownloadActions data={videoData} selectedOption={selectedOption} />
          </section>
        )}

        <HistoryList
          items={history}
          onSelect={runFetch}
          onRemove={removeFromHistory}
          onClear={handleClearHistory}
        />

        <Footer />
      </main>

      <ToastContainer />
      <InstallBanner />
      <UpdateBanner
        visible={updateAvailable}
        onUpdate={applyUpdate}
        onDismiss={dismissUpdate}
      />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <TikSaveApp />
    </ToastProvider>
  );
}
