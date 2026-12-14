import { ExternalLink } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-8 text-center text-xs text-[#7d7d96] space-y-2">
      <p className="leading-relaxed">
        Untuk penggunaan pribadi. Hormati hak cipta kreator.
        <br />
        <a
          href="https://www.tiktok.com/legal/page/global/terms-of-service/id-ID"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 mt-1 text-[#9898b0] hover:text-[#fe2c55] transition-colors"
        >
          <span>Ketentuan Layanan TikTok</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </p>
      <p className="text-[11px] text-[#66667c]">
        Tautan diproses melalui layanan API publik; riwayat hanya disimpan lokal di perangkat Anda.
      </p>
      <p className="text-[10px] text-[#5a5a70] pt-1">TikSave v4.1.0</p>
    </footer>
  );
}
