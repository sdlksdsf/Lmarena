import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ScrollableRowProps {
  children: React.ReactNode;
  label: string;
  itemCount: number;
  className?: string;
  scrollerClassName?: string;
}

interface ScrollState {
  overflowing: boolean;
  canLeft: boolean;
  canRight: boolean;
}

/** A touch-friendly horizontal scroller with visible, keyboard-accessible arrows. */
export const ScrollableRow: React.FC<ScrollableRowProps> = ({
  children,
  label,
  itemCount,
  className = '',
  scrollerClassName = '',
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<ScrollState>({ overflowing: false, canLeft: false, canRight: false });

  const update = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
    const overflowing = maxScroll > 4;
    const next = {
      overflowing,
      canLeft: overflowing && element.scrollLeft > 4,
      canRight: overflowing && element.scrollLeft < maxScroll - 4,
    };
    setState((current) =>
      current.overflowing === next.overflowing &&
      current.canLeft === next.canLeft &&
      current.canRight === next.canRight
        ? current
        : next
    );
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;
    update();
    element.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [itemCount, update]);

  const scroll = useCallback((direction: -1 | 1) => {
    const element = scrollerRef.current;
    if (!element) return;
    const reduceMotion = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({
      left: direction * element.clientWidth * 0.8,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scroll(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      scroll(1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      scrollerRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (event.key === 'End') {
      event.preventDefault();
      const element = scrollerRef.current;
      element?.scrollTo({ left: element.scrollWidth, behavior: 'smooth' });
    }
  };

  const arrowClass =
    'absolute inset-y-0 z-20 flex w-9 items-center justify-center text-white transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-0 sm:w-12';

  return (
    <div className={`relative ${className}`}>
      {state.overflowing && (
        <button
          type="button"
          onClick={() => scroll(-1)}
          disabled={!state.canLeft}
          aria-label={`Scroll ${label} left`}
          title={`Scroll ${label} left`}
          className={`${arrowClass} left-0 bg-gradient-to-r from-black/85 to-transparent`}
        >
          <ChevronLeft className="h-7 w-7" />
        </button>
      )}

      <div
        ref={scrollerRef}
        role="region"
        aria-label={`${label} — scrollable titles`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className={`no-scrollbar overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60 ${scrollerClassName}`}
      >
        {children}
      </div>

      {state.overflowing && (
        <button
          type="button"
          onClick={() => scroll(1)}
          disabled={!state.canRight}
          aria-label={`Scroll ${label} right`}
          title={`Scroll ${label} right`}
          className={`${arrowClass} right-0 bg-gradient-to-l from-black/85 to-transparent`}
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      )}
    </div>
  );
};
