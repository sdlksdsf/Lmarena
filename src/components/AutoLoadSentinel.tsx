import React, { useEffect, useRef } from 'react';

interface AutoLoadSentinelProps {
  onLoadMore: () => void;
  enabled?: boolean;
  loading?: boolean;
  rootMargin?: string;
  className?: string;
}

/**
 * Requests the next batch when the sentinel approaches the viewport. There is
 * deliberately no button: scrolling and short pages both trigger loading.
 */
export const AutoLoadSentinel: React.FC<AutoLoadSentinelProps> = ({
  onLoadMore,
  enabled = true,
  loading = false,
  rootMargin = '800px 0px',
  className = '',
}) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onLoadMore);

  useEffect(() => {
    callbackRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!enabled || !element) return;

    let disposed = false;
    const request = () => {
      if (!disposed && !loading) callbackRef.current();
    };

    // Older browsers still get automatic loading through scroll/resize events.
    if (typeof IntersectionObserver === 'undefined') {
      const checkPosition = () => {
        const rect = element.getBoundingClientRect();
        if (rect.top <= window.innerHeight + 800 && rect.bottom >= -800) request();
      };
      window.addEventListener('scroll', checkPosition, { passive: true });
      window.addEventListener('resize', checkPosition);
      checkPosition();
      return () => {
        disposed = true;
        window.removeEventListener('scroll', checkPosition);
        window.removeEventListener('resize', checkPosition);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) request();
      },
      { rootMargin }
    );
    observer.observe(element);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [enabled, loading, rootMargin]);

  return (
    <div
      ref={sentinelRef}
      className={className}
      data-auto-load-sentinel="true"
      aria-hidden="true"
    />
  );
};
