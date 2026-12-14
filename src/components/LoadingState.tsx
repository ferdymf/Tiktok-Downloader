import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  onCancel: () => void;
}

export function LoadingState({ onCancel }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-10 px-4 surface-card rounded-2xl animate-fade-in"
    >
      <Loader2 className="w-9 h-9 text-[#fe2c55] animate-spin mb-3" aria-hidden="true" />
      <p className="text-sm text-[#b4b4c8] font-medium">Mengambil info video...</p>
      <button
        type="button"
        onClick={onCancel}
        className="mt-3 px-3.5 py-1.5 rounded-lg text-xs text-[#9898b0] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] transition-colors"
      >
        Batalkan
      </button>
    </div>
  );
}
