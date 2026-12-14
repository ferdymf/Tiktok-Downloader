import { RefreshCw, X } from 'lucide-react';

interface UpdateBannerProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({ visible, onUpdate, onDismiss }: UpdateBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-50 max-w-sm mx-auto safe-bottom-offset animate-fade-in"
    >
      <div className="surface-card rounded-2xl px-4 py-3 shadow-2xl border-[#25f4ee]/35 flex items-center gap-3">
        <RefreshCw className="w-4 h-4 text-[#25f4ee] shrink-0" aria-hidden="true" />
        <p className="text-xs text-[#f2f2fa] flex-1">Versi baru TikSave tersedia.</p>
        <button
          type="button"
          onClick={onUpdate}
          className="px-3 py-1.5 rounded-lg bg-[#25f4ee] text-black text-xs font-semibold hover:bg-[#19e2dc] transition-colors shrink-0"
        >
          Perbarui
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan pembaruan"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9898b0] hover:text-white hover:bg-white/10 shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
