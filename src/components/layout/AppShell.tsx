import type { ReactNode } from 'react';

import { COPY } from '@/copy';

export interface AppShellProps {
  children: ReactNode;
  banner?: ReactNode;
  className?: string;
}

export function AppShell({
  children,
  banner,
  className,
}: AppShellProps) {
  const mainClasses = [
    'flex min-h-0 flex-1 flex-col focus:outline-none',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex min-h-dvh flex-col bg-transparent text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:border focus:border-line focus:bg-overlay focus:px-4 focus:py-2.5 focus:font-mono focus:text-dateline focus:uppercase focus:tracking-widest focus:text-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
      >
        {COPY.shell.skipToContent}
      </a>
      {banner}
      <main id="main" tabIndex={-1} className={mainClasses}>
        {children}
      </main>
    </div>
  );
}
