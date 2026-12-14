import { useEffect, useRef, useState } from 'react';

const PULL_THRESHOLD = 84;
const MAX_PULL_DISPLAY = 56;

function hasScrolledAncestor(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable =
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight;
    if (isScrollable && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export interface PullToRefreshState {
  pullDistance: number;
  ready: boolean;
  refreshing: boolean;
}

export function usePullToRefresh(): PullToRefreshState {
  const [state, setState] = useState<PullToRefreshState>({
    pullDistance: 0,
    ready: false,
    refreshing: false,
  });

  const startYRef = useRef(0);
  const pullingRef = useRef(false);
  const refreshingRef = useRef(false);
  const pullPxRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !('ontouchstart' in window)) return;

    const reset = () => {
      pullingRef.current = false;
      pullPxRef.current = 0;
      setState((prev) =>
        prev.pullDistance === 0 && !prev.ready
          ? prev
          : { pullDistance: 0, ready: false, refreshing: prev.refreshing }
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 0 || hasScrolledAncestor(e.target)) {
        pullingRef.current = false;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = true;
      pullPxRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullingRef.current || refreshingRef.current || e.touches.length !== 1) return;

      const dy = e.touches[0].clientY - startYRef.current;
      if (dy <= 0 || window.scrollY > 0) {
        reset();
        return;
      }

      pullPxRef.current = dy;
      const pct = Math.min(dy / PULL_THRESHOLD, 1);
      const damped = Math.round(Math.pow(pct, 0.6) * MAX_PULL_DISPLAY);
      setState({
        pullDistance: damped,
        ready: dy >= PULL_THRESHOLD,
        refreshing: false,
      });
    };

    const onTouchEnd = () => {
      if (!pullingRef.current || refreshingRef.current) return;
      if (pullPxRef.current >= PULL_THRESHOLD) {
        refreshingRef.current = true;
        setState({ pullDistance: MAX_PULL_DISPLAY, ready: true, refreshing: true });
        setTimeout(() => {
          window.location.reload();
        }, 450);
      } else {
        reset();
      }
    };

    const onTouchCancel = () => {
      if (!refreshingRef.current) reset();
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchCancel);
    };
  }, []);

  return state;
}
