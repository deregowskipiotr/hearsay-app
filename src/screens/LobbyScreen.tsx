import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

import { Masthead } from '@/components/layout/Masthead';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { roomPath } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';

const COPIED_RESET_MS = 2_500;

export function LobbyScreen() {
  const headingRef = useFocusOnPhaseChange('lobby');
  const room = useRoomStore((state) => state.room);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (room === null) {
    return null;
  }

  const handleCopyLink = async (): Promise<void> => {
    const shareUrl = `${window.location.origin}${roomPath(room.code)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, COPIED_RESET_MS);
    } catch {
      // Clipboard API unavailable; code remains prominently visible to read aloud.
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead dateline={COPY.lobby.dateline} />

      <div className="my-auto flex flex-col items-start gap-8 py-10">
        <div className="space-y-2">
          <p className="font-mono text-dateline uppercase tracking-widest text-ink-subtle">
            {COPY.lobby.roomCodeLabel}
          </p>
          <div className="rounded-md border border-line bg-raised px-8 py-6">
            <p className="font-mono text-5xl font-medium uppercase tracking-widest text-ink md:text-6xl">
              {room.code}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => void handleCopyLink()}
          >
            {copied ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <Copy size={18} aria-hidden="true" />
            )}
            <span>{copied ? COPY.lobby.copied : COPY.lobby.copyLink}</span>
          </Button>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {copied ? COPY.lobby.copied : ''}
          </span>
        </div>

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-body text-secret font-normal tracking-normal text-ink-muted focus:outline-none"
        >
          {COPY.lobby.waitingForPartner}
        </h1>
      </div>
    </div>
  );
}
