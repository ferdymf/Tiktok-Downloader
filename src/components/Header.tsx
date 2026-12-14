import { Download } from 'lucide-react';

export function Header() {
  return (
    <header className="text-center mb-7 animate-fade-in">
      <div className="inline-flex items-center gap-2.5 mb-3.5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#fe2c55] to-[#ff6b8a] flex items-center justify-center shadow-lg shadow-[#fe2c55]/20">
          <Download className="w-4 h-4 text-white" aria-hidden="true" />
        </div>
        <span className="text-lg font-semibold tracking-tight text-white">TikSave</span>
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">
        Download Video <span className="text-gradient-pink">TikTok</span>
      </h1>
      <p className="text-sm text-[#9898b0]">
        Tanpa watermark · HD, Slideshow &amp; MP3 · Gratis
      </p>
    </header>
  );
}
