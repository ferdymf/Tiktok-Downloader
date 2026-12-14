import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, ClipboardPaste, Link2, Loader2, X } from 'lucide-react';
import type { FetchState } from '../types';
import { extractTikTokUrl, isValidTikTokUrl } from '../lib/tiktokUrl';
import { useToast } from '../hooks/useToast';

interface UrlFormProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (validUrl: string) => void;
  state: FetchState;
  error: string | null;
}

export function UrlForm({ value, onChange, onSubmit, state, error }: UrlFormProps) {
  const [focused, setFocused] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pasteStatus, setPasteStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const inputRef = useRef<HTMLInputElement>(null);
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { info, error: toastError } = useToast();

  const isLoading = state === 'loading';
  const hasValidUrl = isValidTikTokUrl(value);
  const displayError = localError || error;

  useEffect(() => {
    return () => {
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    };
  }, []);

  const flashPaste = (status: 'ok' | 'err') => {
    setPasteStatus(status);
    if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = setTimeout(() => setPasteStatus('idle'), 1500);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmed = value.trim();
    if (!trimmed) {
      setLocalError('Masukkan tautan TikTok terlebih dahulu.');
      inputRef.current?.focus();
      return;
    }

    const extracted = extractTikTokUrl(trimmed);
    if (!extracted) {
      setLocalError('URL tidak valid. Pastikan tautan berasal dari TikTok.');
      inputRef.current?.focus();
      return;
    }

    setLocalError(null);
    if (extracted !== value) {
      onChange(extracted);
    }
    onSubmit(extracted);
  };

  const handlePaste = async () => {
    if (isLoading) return;
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      flashPaste('err');
      info('Tempel manual', 'Tekan dan tahan kolom input untuk menempel tautan.');
      inputRef.current?.focus();
      return;
    }

    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        flashPaste('err');
        info('Clipboard kosong', 'Salin tautan video dari TikTok terlebih dahulu.');
        return;
      }

      const extracted = extractTikTokUrl(clipText);
      const nextVal = extracted ?? clipText;
      onChange(nextVal);
      setLocalError(null);
      flashPaste('ok');
      inputRef.current?.focus();
    } catch {
      flashPaste('err');
      toastError('Izin clipboard ditolak', 'Tempel tautan secara manual di kolom input.');
      inputRef.current?.focus();
    }
  };

  const handleClear = () => {
    onChange('');
    setLocalError(null);
    inputRef.current?.focus();
  };

  return (
    <div className="w-full mb-6">
      <form onSubmit={handleSubmit} noValidate>
        <div
          className={`flex items-center gap-1.5 bg-[#0d0d12] rounded-2xl p-1.5 border transition-colors duration-150 ${
            focused
              ? 'border-[#fe2c55]/70 ring-2 ring-[#fe2c55]/15'
              : 'border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/[0.04] shrink-0">
            <Link2 className="w-4 h-4 text-[#9898b0]" aria-hidden="true" />
          </div>

          <input
            ref={inputRef}
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              if (localError) setLocalError(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Tempel tautan TikTok..."
            aria-label="Tautan video TikTok"
            aria-invalid={Boolean(displayError)}
            disabled={isLoading}
            className="flex-1 min-w-0 bg-transparent text-base text-[#f2f2fa] placeholder:text-[#6e6e85] focus:outline-none disabled:opacity-50 py-2.5 px-1"
          />

          {value ? (
            <button
              type="button"
              onClick={handleClear}
              disabled={isLoading}
              aria-label="Hapus tautan"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#9898b0] hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all shrink-0 disabled:opacity-40"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePaste}
              disabled={isLoading}
              aria-label="Tempel tautan dari clipboard"
              title="Tempel dari clipboard"
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all active:scale-95 shrink-0 disabled:opacity-40 ${
                pasteStatus === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : pasteStatus === 'err'
                    ? 'bg-red-500/15 border-red-500/40 text-red-400'
                    : 'bg-white/[0.05] border-white/10 text-[#b4b4c8] hover:text-white hover:bg-white/10'
              }`}
            >
              {pasteStatus === 'ok' ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className={`flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl font-semibold text-sm transition-all active:scale-95 shrink-0 ${
              hasValidUrl && !isLoading
                ? 'bg-[#fe2c55] text-white hover:bg-[#ff3d65] shadow-lg shadow-[#fe2c55]/25'
                : 'bg-white/[0.08] text-[#9898b0] hover:bg-white/[0.12]'
            } disabled:opacity-60 disabled:cursor-wait`}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <span>Ambil</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>

      {displayError && (
        <div
          role="alert"
          className="mt-3 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 animate-fade-in"
        >
          {displayError}
        </div>
      )}
    </div>
  );
}
