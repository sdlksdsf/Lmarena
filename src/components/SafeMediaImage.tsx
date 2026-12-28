import React, { useEffect, useState } from 'react';
import { safeMediaUrl } from '../utils/media';

interface SafeMediaImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'onError'> {
  src?: string;
  alt: string;
  fallback?: React.ReactNode;
}

/** Render only validated HTTPS artwork and replace broken images with a fallback. */
export const SafeMediaImage: React.FC<SafeMediaImageProps> = ({
  src,
  alt,
  fallback = null,
  className,
  loading = 'lazy',
  ...imageProps
}) => {
  const safeSrc = safeMediaUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [safeSrc]);

  if (!safeSrc || failed) return <>{fallback}</>;

  return (
    <img
      {...imageProps}
      src={safeSrc}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
};
