'use client';

import { useEffect, useState } from 'react';
import { placeholderFor } from '@/lib/placeholder';

interface ProductImageProps {
  src?: string;
  category?: string;
  alt: string;
  className?: string;
}

export default function ProductImage({
  src,
  category,
  alt,
  className,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const resolvedSrc = !src || failed ? placeholderFor(category) : src;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => {
        if (src && !failed) {
          setFailed(true);
        }
      }}
    />
  );
}
