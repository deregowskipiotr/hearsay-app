import { COPY } from '@/copy';

export interface PartnerStatusProps {
  online: boolean;
  ready?: boolean;
  showReady?: boolean;
}

export function PartnerStatus({
  online,
  ready = false,
  showReady = false,
}: PartnerStatusProps) {
  const label = !online
    ? COPY.partner.offline
    : showReady && ready
      ? COPY.partner.ready
      : COPY.partner.online;

  return (
    <div className="inline-flex items-center gap-2 font-mono text-dateline uppercase tracking-widest text-ink-subtle">
      <span
        aria-hidden="true"
        className={
          online
            ? 'inline-block h-2 w-2 rounded-sm bg-ink-muted'
            : 'inline-block h-2 w-2 rounded-sm border border-ink-subtle bg-transparent'
        }
      />
      <span>{label}</span>
    </div>
  );
}
