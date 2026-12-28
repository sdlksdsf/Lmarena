import React, { Fragment, useEffect, useState } from 'react';
import type { MediaItem } from '../types';

interface PaginatedGridProps {
  items: MediaItem[];
  renderItem: (item: MediaItem) => React.ReactNode;
  pageSize?: number;
  className?: string;
}

/** Keep large provider catalogs responsive by revealing cards in bounded batches. */
export const PaginatedGrid: React.FC<PaginatedGridProps> = ({
  items,
  renderItem,
  pageSize = 60,
  className = '',
}) => {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount((current) => Math.max(pageSize, Math.min(current, items.length)));
  }, [items.length, pageSize]);

  const visible = items.slice(0, visibleCount);
  const remaining = Math.max(0, items.length - visibleCount);

  return (
    <>
      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 ${className}`}>
        {visible.map((item) => <Fragment key={item.id}>{renderItem(item)}</Fragment>)}
      </div>
      {remaining > 0 && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((current) => current + pageSize)}
            className="rounded-xl border border-white/20 bg-white/5 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
          >
            Show {Math.min(pageSize, remaining)} more
          </button>
          <p className="mt-2 text-[11px] text-white/35">
            {visible.length.toLocaleString()} of {items.length.toLocaleString()} loaded titles shown
          </p>
        </div>
      )}
    </>
  );
};
