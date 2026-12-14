interface OfflineBannerProps {
  offline: boolean;
}

export function OfflineBanner({ offline }: OfflineBannerProps) {
  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 left-0 right-0 z-50 bg-[#140c0e] border-b border-red-500/25 px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-medium text-[#f2f2fa] safe-top-pad"
    >
      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" aria-hidden="true" />
      <span>Tidak ada koneksi internet. Unduhan tidak tersedia.</span>
    </div>
  );
}
