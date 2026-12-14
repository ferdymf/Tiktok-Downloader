import { useEffect, useState } from 'react';
import { Film, Heart, Images, MessageCircle, Play } from 'lucide-react';
import type { TikTokMediaData } from '../types';
import { formatCount, formatDuration } from '../lib/format';

interface VideoPreviewProps {
  data: TikTokMediaData;
}

export function VideoPreview({ data }: VideoPreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [data.id, data.cover]);

  const isSlideshow = data.images.length > 0;
  const hasStats =
    data.stats.likes > 0 || data.stats.comments > 0 || data.stats.plays > 0;
  const hasHd = data.options.some((opt) => opt.key === 'hd');

  return (
    <div className="flex gap-4 p-4">
      <div className="relative w-24 h-32 shrink-0 rounded-xl overflow-hidden bg-[#181822] flex items-center justify-center">
        {data.cover && !imgFailed ? (
          <img
            src={data.cover}
            alt={`Thumbnail ${data.title}`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Film className="w-7 h-7 text-[#5a5a70]" aria-hidden="true" />
        )}
        <div className="absolute inset-0 bg-black/15 pointer-events-none" />
        {isSlideshow ? (
          <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-[10px] text-white font-medium inline-flex items-center gap-1">
            <Images className="w-2.5 h-2.5" aria-hidden="true" />
            <span>{data.images.length}</span>
          </div>
        ) : (
          <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-[10px] text-white font-medium">
            {formatDuration(data.duration)}
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
        <div className="select-text">
          <p className="text-sm font-medium text-[#f2f2fa] line-clamp-2 leading-relaxed">
            {data.title}
          </p>
          <p className="text-xs text-[#9898b0] mt-1 truncate">
            @{data.author.uniqueId}
            {data.author.nickname ? ` · ${data.author.nickname}` : ''}
          </p>
        </div>

        {hasStats ? (
          <div className="flex flex-wrap gap-3 mt-2">
            <div className="flex items-center gap-1 text-xs text-[#9898b0]">
              <Heart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatCount(data.stats.likes)}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-[#9898b0]">
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatCount(data.stats.comments)}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-[#9898b0]">
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatCount(data.stats.plays)}</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {hasHd && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#fe2c55]/15 text-[#ff5c7c]">
                HD Asli Tersedia
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/[0.06] text-[#9898b0]">
              {isSlideshow ? `Slideshow · ${data.images.length} Foto` : 'Tanpa Watermark'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
