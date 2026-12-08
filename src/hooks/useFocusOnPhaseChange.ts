import { useEffect, useRef, type RefObject } from 'react';

export function useFocusOnPhaseChange<
  T extends HTMLElement = HTMLHeadingElement,
>(phaseKey: string): RefObject<T | null> {
  const headingRef = useRef<T | null>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [phaseKey]);

  return headingRef;
}
