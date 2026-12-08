import { WifiOff } from 'lucide-react';

import { COPY } from '@/copy';
import type { StoreConnectionStatus } from '@/state/roomStore';

export interface ConnectionBannerProps {
  status: StoreConnectionStatus;
}

export function ConnectionBanner({ status }: ConnectionBannerProps) {
  if (status !== 'reconnecting' && status !== 'error') {
    return null;
  }

  const isError = status === 'error';
  const message = isError
    ? COPY.connection.error
    : COPY.connection.reconnecting;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className="border-b border-line bg-overlay px-8 py-2.5 text-ink"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-3">
        <WifiOff
          size={16}
          aria-hidden="true"
          className="shrink-0 text-ink-muted"
        />
        <span className="font-mono text-dateline uppercase tracking-widest text-ink">
          {message}
        </span>
      </div>
    </div>
  );
}
