import { useRef, type RefObject } from 'react';
import { AlertDialog } from 'radix-ui';

import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';

export interface RevealConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

export function RevealConfirm({
  open,
  onOpenChange,
  onConfirm,
  returnFocusRef,
}: RevealConfirmProps) {
  const keepPlayingRef = useRef<HTMLButtonElement | null>(null);

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-base/80 backdrop-blur-xs" />
        <AlertDialog.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            keepPlayingRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocusRef?.current) {
              event.preventDefault();
              returnFocusRef.current.focus();
            }
          }}
          className="surface-obsidian-elevated fixed top-1/2 left-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg p-7 focus:outline-none"
        >
          <AlertDialog.Title className="font-display text-2xl font-medium tracking-tight text-ink">
            {COPY.revealConfirm.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-3 font-body text-body text-ink-muted">
            {COPY.revealConfirm.description}
          </AlertDialog.Description>

          <div className="mt-7 flex items-center justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button ref={keepPlayingRef} variant="secondary" size="md">
                {COPY.revealConfirm.keepPlaying}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="primary" size="md" onClick={onConfirm}>
                {COPY.revealConfirm.confirmReveal}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
