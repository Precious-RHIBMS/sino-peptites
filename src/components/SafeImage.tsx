import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';

interface ProductImageSkeletonProps {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

/**
 * Laboratory-styled loading skeleton shown while resolving Firebase Storage
 * image URLs and decoding image bytes.
 */
export function ProductImageSkeleton({
  tone = 'light',
  compact = false,
  className = '',
}: ProductImageSkeletonProps) {
  const isDark = tone === 'dark';

  if (compact) {
    return (
      <div
        aria-hidden="true"
        className={`w-full h-full rounded-md animate-pulse ${
          isDark ? 'bg-white/10' : 'bg-slate-200/90'
        } ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`w-full h-full rounded-lg overflow-hidden flex flex-col items-center justify-center p-4 animate-pulse ${
        isDark
          ? 'bg-gradient-to-br from-[#0D1626] via-[#131F36] to-[#0A111E]'
          : 'bg-gradient-to-br from-slate-200/80 via-slate-100 to-slate-200/80'
      } ${className}`}
    >
      {/* Subtle research vial / container silhouette */}
      <div className="flex flex-col items-center w-full max-w-[92px]">
        <div
          className={`h-2.5 w-8 rounded-t-sm ${
            isDark ? 'bg-white/15' : 'bg-slate-300/90'
          }`}
        />
        <div
          className={`mt-1 h-16 w-14 rounded-md border flex flex-col items-center justify-center gap-1.5 px-2 ${
            isDark
              ? 'bg-white/[0.06] border-white/10'
              : 'bg-white/75 border-slate-300/70'
          }`}
        >
          <div
            className={`h-2 w-full rounded-sm ${
              isDark ? 'bg-[#1E90FF]/35' : 'bg-[#1E90FF]/25'
            }`}
          />
          <div
            className={`h-1.5 w-4/5 rounded-sm ${
              isDark ? 'bg-white/15' : 'bg-slate-300/80'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  showSkeleton?: boolean;
  skeletonTone?: 'light' | 'dark';
  skeletonCompact?: boolean;
  priority?: boolean;
}

/**
 * Resilient image component with no-referrer policy, optional shimmer skeleton
 * during image download/decode, and an atmospheric laboratory-slate fallback
 * container if an image fails to load.
 */
export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  showSkeleton = false,
  skeletonTone = 'light',
  skeletonCompact = false,
  priority = false,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0A1220] via-[#0E192D] to-[#050B14] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <FlaskConical className="h-8 w-8 text-[#1E90FF]/60 mb-2" strokeWidth={1.5} />
        {fallbackTitle && (
          <span className="text-xs font-medium text-slate-400 line-clamp-2 max-w-[160px]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  if (!showSkeleton) {
    return (
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={className}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
    );
  }

  return (
    <div
      className="relative w-full h-full flex items-center justify-center"
      aria-busy={!isLoaded}
    >
      {!isLoaded && (
        <ProductImageSkeleton
          tone={skeletonTone}
          compact={skeletonCompact}
          className="absolute inset-0 z-0"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setIsLoaded(true);
          setHasError(true);
        }}
        className={`${className} relative z-10 transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
    </div>
  );
}
