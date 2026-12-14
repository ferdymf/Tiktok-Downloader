import { Check, Film, Music, Video } from 'lucide-react';
import type { DownloadOption, QualityKey } from '../types';
import { formatBytes } from '../lib/format';

interface QualitySelectorProps {
  options: DownloadOption[];
  selectedKey: QualityKey;
  onSelect: (key: QualityKey) => void;
}

const ICONS = {
  hd: Film,
  sd: Video,
  audio: Music,
} as const;

export function QualitySelector({ options, selectedKey, onSelect }: QualitySelectorProps) {
  if (options.length === 0) return null;

  return (
    <div className="px-4 pt-3 pb-2">
      <p id="quality-heading" className="text-xs font-medium text-[#9898b0] mb-2.5">
        Pilih kualitas unduhan
      </p>
      <div role="radiogroup" aria-labelledby="quality-heading" className="space-y-2">
        {options.map((opt) => {
          const Icon = ICONS[opt.key];
          const isSelected = selectedKey === opt.key;
          const sizeLabel = formatBytes(opt.size);

          return (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(opt.key)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-150 active:scale-[0.99] ${
                isSelected
                  ? 'border-[#fe2c55] bg-[#fe2c55]/[0.08]'
                  : 'border-white/10 bg-[#14141b] hover:bg-[#1a1a24]'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isSelected ? 'bg-[#fe2c55]/15 text-[#fe2c55]' : 'bg-white/[0.06] text-[#9898b0]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-medium text-[#f2f2fa] truncate">{opt.label}</span>
                  {opt.badge && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#fe2c55]/15 text-[#ff5c7c] shrink-0">
                      {opt.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9898b0] truncate">{opt.desc}</p>
              </div>

              {sizeLabel && (
                <span className="text-[11px] font-medium text-[#9898b0] shrink-0">{sizeLabel}</span>
              )}

              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                  isSelected ? 'border-[#fe2c55] bg-[#fe2c55]' : 'border-white/25'
                }`}
              >
                {isSelected && <Check className="w-3 h-3 text-white" aria-hidden="true" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
