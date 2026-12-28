import React, { Fragment, useEffect, useState } from 'react';
import type { MediaItem } from '../types';
import { AutoLoadSentinel } from './AutoLoadSentinel';

interface PaginatedGridProps {
  items: MediaItem[];
  renderItem: (item: MediaItem) => React.ReactNode;
  pageSize?: number;
  className?: string;
}

/** Reveal loaded cards in bounded batches without requiring a button click. */
export const PaginatedGrid: React.FC<PaginatedGridProps> = ({
  items,
  renderItem,
  pageSize = 60,
  className = '',
}) => {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount((current) =>
      Math.min(items.length, Math.max(pageSize, current))
    );
  }, [items, pageSize]);

  const visible = items.slice(0, visibleCount);
  const remaining = Math.max(0, items.length - visibleCount);

  return (
    <>
      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 ${className}`}>
        {visible.map((item) => <Fragment key={item.id}>{renderItem(item)}</Fragment>)}
      </div>
      {remaining > 0 && (
        <AutoLoadSentinel
          key={visibleCount}
          enabled
          onLoadMore={() =>
            setVisibleCount((current) =>
              Math.min(items.length, current + pageSize)
            )
          }
          className="h-px w-full"
          rootMargin="800px 0px"
        />
      )}
    </>
  );
};
