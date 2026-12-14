import { useEffect, useRef, useState } from 'react';
import { Check, Download, ExternalLink, Image as ImageIcon, Loader2, X } from 'lucide-react';
import type { DownloadOption, TikTokMediaData } from '../types';
import { getApiProxyBaseUrl } from '../lib/api';
import { downloadMediaFile } from '../lib/download';
import { useToast } from '../hooks/useToast';

interface DownloadActionsProps {
  data: TikTokMediaData;
  selectedOption: DownloadOption | null;
}

export function DownloadActions({ data, selectedOption }: DownloadActionsProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { success, info, error: toastError } = useToast();

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setCompleted(false);
    setProgress(null);
  }, [data.id, selectedOption?.key]);

  const proxyBaseUrl = getApiProxyBaseUrl();

  const handlePrimaryDownload = async () => {
    if (!selectedOption || downloading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    setCompleted(false);
    setProgress(null);

    try {
      const result = await downloadMediaFile({
        url: selectedOption.url,
        filename: selectedOption.filename,
        proxyBaseUrl: proxyBaseUrl || undefined,
        signal: controller.signal,
        onProgress: (pct) => setProgress(pct),
      });

      if (result.mode === 'blob' || result.mode === 'proxy') {
        setCompleted(true);
        success('Unduhan dimulai', selectedOption.filename);
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => setCompleted(false), 2500);
      } else {
        info(
          'Dibuka di tab baru',
          'Browser membatasi unduhan langsung. Simpan lewat menu atau tekan tahan media.'
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        info('Unduhan dibatalkan');
      } else {
        const msg = err instanceof Error ? err.message : 'Coba gunakan tautan langsung.';
        toastError('Unduhan gagal', msg);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setDownloading(false);
      setProgress(null);
    }
  };

  const handleCancelDownload = () => {
    abortRef.current?.abort();
  };

  const handlePhotoDownload = async (imgUrl: string, index: number) => {
    if (activePhotoIdx !== null) return;
    setActivePhotoIdx(index);
    try {
      const filename = `${data.id}_foto_${index + 1}.jpg`;
      const res = await downloadMediaFile({
        url: imgUrl,
        filename,
        proxyBaseUrl: proxyBaseUrl || undefined,
      });
      if (res.mode === 'direct') {
        info(`Foto #${index + 1} dibuka di tab baru`, 'Tekan tahan gambar untuk menyimpan.');
      } else {
        success(`Foto #${index + 1} diunduh`, filename);
      }
    } catch {
      toastError(`Gagal mengunduh foto #${index + 1}`);
    } finally {
      setActivePhotoIdx(null);
    }
  };

  return (
    <div className="px-4 pb-4 pt-2 space-y-4">
      {data.images.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#9898b0] inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Foto Slideshow ({data.images.length})</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {data.images.map((imgUrl, idx) => (
              <div
                key={`${data.id}-img-${idx}`}
                className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#181822] border border-white/10"
              >
                <img
                  src={imgUrl}
                  alt={`Slide ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handlePhotoDownload(imgUrl, idx)}
                  disabled={activePhotoIdx !== null}
                  aria-label={`Unduh foto ${idx + 1}`}
                  className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-lg bg-black/75 text-white flex items-center justify-center hover:bg-[#fe2c55] transition-colors active:scale-95 disabled:opacity-50"
                >
                  {activePhotoIdx === idx ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedOption && (
        <div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrimaryDownload}
              disabled={downloading}
              className={`flex-1 flex items-center justify-center gap-2 h-12 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] shadow-lg ${
                completed
                  ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                  : 'bg-[#25f4ee] text-black hover:bg-[#19e2dc] shadow-[#25f4ee]/20'
              } disabled:opacity-80 disabled:cursor-wait`}
            >
              {downloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>
                    {progress !== null ? `Mengunduh ${progress}%...` : 'Menyiapkan unduhan...'}
                  </span>
                </>
              ) : completed ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Unduhan Dimulai!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh {selectedOption.label}</span>
                </>
              )}
            </button>

            {downloading && (
              <button
                type="button"
                onClick={handleCancelDownload}
                aria-label="Batalkan unduhan"
                className="w-12 h-12 rounded-xl bg-white/[0.08] border border-white/10 text-[#f2f2fa] flex items-center justify-center hover:bg-red-500/20 hover:border-red-500/40 hover:text-red-300 transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {downloading && progress !== null && (
            <progress
              value={progress}
              max={100}
              aria-label="Progres unduhan"
              className="w-full h-1.5 mt-2.5 rounded-full overflow-hidden tiksave-progress"
            />
          )}

          <div className="mt-3 text-center">
            <a
              href={selectedOption.url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs text-[#9898b0] hover:text-[#25f4ee] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Buka tautan langsung</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
