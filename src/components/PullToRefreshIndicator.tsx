import { Loader2 } from 'lucide-react';
import type { PullToRefreshState } from '../hooks/usePullToRefresh';

export function PullToRefreshIndicator({ pullDistance, ready, refreshing }: PullToRefreshState) {
  if (pullDistance <= 0 && !refreshing) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-40 flex items-center justify-center gap-2 h-12 bg-[#0d0d12] border-b border-white/10 text-xs font-medium text-[#9898b0] pointer-events-none safe-top-pad"
      style={{
        transform: `translateY(${refreshing ? 0 : pullDistance - 48}px)`,
      }}
    >
      <Loader2
        className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#fe2c55]' : ready ? 'text-[#25f4ee]' : ''}`}
      />
      <span>
        {refreshing ? 'Memuat ulang...' : ready ? 'Lepas untuk muat ulang' : 'Tarik untuk muat ulang'}
      </span>
    </div>
  );
}
