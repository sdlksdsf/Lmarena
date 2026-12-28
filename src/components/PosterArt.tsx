import React, { useEffect, useState } from 'react';
import type { MediaItem } from '../types';

interface PosterArtProps {
  item: MediaItem;
  className?: string;
  showTitle?: boolean;
  variant?: 'poster' | 'backdrop';
}

export const PosterArt: React.FC<PosterArtProps> = ({
  item,
  className = '',
  showTitle = false,
  variant = 'poster',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = variant === 'backdrop' ? item.backdropUrl || item.posterUrl : item.posterUrl || item.backdropUrl;
  const [c1, c2, c3] = item.palette;

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  return (
    <div
      className={`relative overflow-hidden select-none bg-[#181818] ${className}`}
      style={
        !src || imgFailed
          ? {
              background: `linear-gradient(155deg, ${c1}55 0%, ${c2} 48%, ${c3} 100%)`,
            }
          : undefined
      }
    >
      {src && !imgFailed ? (
        <img
          src={src}
          alt={item.title}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <span className="font-display text-center text-xl font-extrabold uppercase tracking-wider text-white/25">
            {item.title}
          </span>
        </div>
      )}

      {/* Clean Netflix cinema vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-transparent opacity-80" />

      {showTitle && (
        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3 className="text-sm font-semibold leading-tight text-white drop-shadow line-clamp-1">
            {item.title}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-white/75">
            <span className="text-emerald-400">{item.score > 0 ? `★ ${item.score}/10` : 'Not rated'}</span>
            <span>·</span>
            <span className="rounded border border-white/30 px-1 text-[9px]">{item.rating}</span>
            <span>·</span>
            <span>{item.year || 'TBA'}</span>
          </div>
        </div>
      )}
    </div>
  );
};
