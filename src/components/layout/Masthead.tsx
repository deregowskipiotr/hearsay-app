import type { ReactNode } from 'react';

import { COPY } from '@/copy';

export interface MastheadProps {
  dateline?: string;
  right?: ReactNode;
}

export function Masthead({ dateline, right }: MastheadProps) {
  return (
    <header className="flex items-center justify-between gap-6 border-b border-rule pb-4">
      <div className="flex items-baseline gap-6">
        <span className="font-display text-2xl font-medium tracking-tight text-ink">
          {COPY.wordmark}
        </span>
        {dateline ? (
          <span className="font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
            {dateline}
          </span>
        ) : null}
      </div>
      {right ? <div className="flex items-center gap-3">{right}</div> : null}
    </header>
  );
}
