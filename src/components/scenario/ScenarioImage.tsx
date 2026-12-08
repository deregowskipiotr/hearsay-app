import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

import { COPY } from '@/copy';

export type ImageLoadState = 'loading' | 'loaded' | 'error';

export interface ScenarioImageProps {
  src: string;
  alt: string;
  onSettled: () => void;
}

export function ScenarioImage({ src, alt, onSettled }: ScenarioImageProps) {
  const [status, setStatus] = useState<ImageLoadState>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const settledRef = useRef(false);

  const notifySettled = (nextStatus: 'loaded' | 'error'): void => {
    setStatus(nextStatus);
    if (!settledRef.current) {
      settledRef.current = true;
      onSettled();
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img === null || !img.complete || settledRef.current) {
      return;
    }
    const nextStatus: 'loaded' | 'error' =
      img.naturalWidth > 0 ? 'loaded' : 'error';
    const frameId = requestAnimationFrame(() => {
      setStatus(nextStatus);
      if (!settledRef.current) {
        settledRef.current = true;
        onSettled();
      }
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [src, onSettled]);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm border border-line bg-raised lg:max-h-[calc(100dvh-9rem)]">
      {status !== 'error' ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={1200}
          height={900}
          decoding="async"
          onLoad={() => notifySettled('loaded')}
          onError={() => notifySettled('error')}
          className={
            status === 'loaded'
              ? 'h-full w-full object-cover'
              : 'h-full w-full object-cover opacity-0'
          }
        />
      ) : null}

      {status === 'loading' ? (
        <div
          role="status"
          aria-label={COPY.scenario.imageLoading}
          className="absolute inset-0 flex items-center justify-center bg-raised p-8"
        >
          <div className="h-full w-full rounded-sm border border-line bg-base/40" />
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-raised p-8 text-center">
          <ImageOff
            size={28}
            aria-hidden="true"
            className="text-ink-subtle"
          />
          <p className="font-mono text-dateline uppercase tracking-widest text-ink-subtle">
            {COPY.scenario.imageFallbackLabel}
          </p>
          <p className="max-w-[40ch] font-body text-body leading-relaxed text-ink-muted">
            {alt}
          </p>
        </div>
      ) : null}
    </div>
  );
}
