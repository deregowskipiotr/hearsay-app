import { useMemo, useSyncExternalStore } from 'react';

import { isValidCode, normalizeCode } from '@/domain/codes';

export type AppRoute =
  | { kind: 'landing' }
  | { kind: 'room'; code: string }
  | { kind: 'notFound'; pathname: string };

const ROOM_ROUTE_PATTERN = /^\/room\/([^/]+)$/;

const routeListeners = new Set<() => void>();

function notifyRouteListeners(): void {
  for (const listener of routeListeners) {
    listener();
  }
}

function getCurrentPathname(): string {
  if (typeof window === 'undefined') {
    return '/';
  }
  return window.location.pathname;
}

function subscribeToRoute(listener: () => void): () => void {
  routeListeners.add(listener);

  if (typeof window === 'undefined') {
    return () => {
      routeListeners.delete(listener);
    };
  }

  const handlePopState = (): void => {
    listener();
  };

  window.addEventListener('popstate', handlePopState);
  return () => {
    routeListeners.delete(listener);
    window.removeEventListener('popstate', handlePopState);
  };
}

export function parseRoute(pathname: string): AppRoute {
  const withoutQuery = pathname.split(/[?#]/, 1)[0] ?? '/';
  const cleaned =
    withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, '') : withoutQuery;

  if (cleaned === '' || cleaned === '/') {
    return { kind: 'landing' };
  }

  const match = ROOM_ROUTE_PATTERN.exec(cleaned);
  if (match) {
    const rawSegment = match[1];
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawSegment);
    } catch {
      return { kind: 'notFound', pathname };
    }
    const normalized = normalizeCode(decoded);
    if (isValidCode(normalized)) {
      return { kind: 'room', code: normalized };
    }
  }

  return { kind: 'notFound', pathname };
}

export function roomPath(code: string): string {
  return `/room/${normalizeCode(code)}`;
}

export function navigate(
  to: string,
  options: { replace?: boolean } = {},
): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (window.location.pathname === to) {
    return;
  }
  if (options.replace) {
    window.history.replaceState(null, '', to);
  } else {
    window.history.pushState(null, '', to);
  }
  notifyRouteListeners();
}

export function useRoute(): AppRoute {
  const pathname = useSyncExternalStore(
    subscribeToRoute,
    getCurrentPathname,
    () => '/',
  );
  return useMemo(() => parseRoute(pathname), [pathname]);
}
