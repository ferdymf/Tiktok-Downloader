import { useState } from 'react';
import { Clock, Film, History, X } from 'lucide-react';
import type { HistoryItem } from '../types';

interface HistoryListProps {
  items: HistoryItem[];
  disabled?: boolean;
  onSelect: (url: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

function HistoryThumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-10 h-14 rounded-lg bg-[#181822] flex items-center justify-center shrink-0">
        <Film className="w-4 h-4 text-[#5a5a70]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-10 h-14 rounded-lg object-cover bg-[#181822] shrink-0"
    />
  );
}

export function HistoryList({
  items,
  disabled = false,
  onSelect,
  onRemove,
  onClear,
}: HistoryListProps) {
  if (items.length === 0) return null;

  return (
    <section id="recent" aria-label="Riwayat unduhan terbaru" className="mt-6 animate-fade-in">
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#9898b0]" aria-hidden="true" />
            <h2 className="text-sm font-medium text-[#f2f2fa]">Riwayat Terbaru</h2>
            <span className="text-xs text-[#9898b0]">({items.length})</span>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-[#9898b0] hover:text-red-400 px-2 py-1 rounded-md transition-colors"
          >
            Hapus semua
          </button>
        </div>

        <ul className="max-h-60 overflow-y-auto divide-y divide-white/[0.06] no-scrollbar">
          {items.map((item) => (
            <li
              key={item.id}
              className="group flex items-center gap-2 px-3 py-2.5 hover:bg-white/[0.04] transition-colors"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(item.url)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left disabled:opacity-50"
              >
                <HistoryThumb src={item.thumbnail} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#f2f2fa] line-clamp-1">{item.title}</p>
                  <p className="text-xs text-[#9898b0] flex items-center gap-1 mt-0.5 truncate">
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">@{item.author}</span>
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Hapus ${item.title} dari riwayat`}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9898b0] hover:text-red-400 hover:bg-white/[0.08] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 transition-all shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
