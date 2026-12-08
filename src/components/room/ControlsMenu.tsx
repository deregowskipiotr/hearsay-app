import { useRef, useState } from 'react';
import {
  Ellipsis,
  Eye,
  LogOut,
  Pause,
  Play,
  Plus,
  SkipForward,
} from 'lucide-react';
import { DropdownMenu } from 'radix-ui';

import { RevealConfirm } from '@/components/room/RevealConfirm';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import type { TimerStatus } from '@/domain/types';

export interface ControlsMenuProps {
  timerStatus: TimerStatus;
  onPause: () => void;
  onResume: () => void;
  onAddTime: () => void;
  onReveal: () => void;
  onSkip: () => void;
  onLeave: () => void;
}

const MENU_ITEM_CLASSES =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-sm px-3.5 py-2 font-body text-body text-ink outline-none select-none transition-colors duration-150 data-[highlighted]:bg-mahogany/45 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40';

export function ControlsMenu({
  timerStatus,
  onPause,
  onResume,
  onAddTime,
  onReveal,
  onSkip,
  onLeave,
}: ControlsMenuProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const isReading = timerStatus === 'idle';
  const isPaused = timerStatus === 'paused';

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button
            ref={triggerRef}
            variant="secondary"
            size="md"
            aria-label={COPY.controls.triggerLabel}
          >
            <Ellipsis size={18} aria-hidden="true" />
            <span>{COPY.controls.triggerLabel}</span>
          </Button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="surface-obsidian-elevated z-30 min-w-60 rounded-md p-1.5"
          >
            <DropdownMenu.Item
              disabled={isReading}
              onSelect={() => {
                if (isPaused) {
                  onResume();
                } else {
                  onPause();
                }
              }}
              className={MENU_ITEM_CLASSES}
            >
              {isPaused ? (
                <Play size={16} aria-hidden="true" className="text-ink-muted" />
              ) : (
                <Pause size={16} aria-hidden="true" className="text-ink-muted" />
              )}
              <span>
                {isPaused ? COPY.controls.resume : COPY.controls.pause}
              </span>
            </DropdownMenu.Item>

            <DropdownMenu.Item
              disabled={isReading}
              onSelect={onAddTime}
              className={MENU_ITEM_CLASSES}
            >
              <Plus size={16} aria-hidden="true" className="text-ink-muted" />
              <span>{COPY.controls.addTwoMinutes}</span>
            </DropdownMenu.Item>

            <DropdownMenu.Item
              disabled={isReading}
              onSelect={() => setConfirmOpen(true)}
              className={MENU_ITEM_CLASSES}
            >
              <Eye size={16} aria-hidden="true" className="text-ink-muted" />
              <span>{COPY.controls.revealNow}</span>
            </DropdownMenu.Item>

            <DropdownMenu.Separator className="my-1.5 h-px bg-line" />

            <DropdownMenu.Item
              onSelect={onSkip}
              className={MENU_ITEM_CLASSES}
            >
              <SkipForward
                size={16}
                aria-hidden="true"
                className="text-ink-muted"
              />
              <span>{COPY.controls.skipScenario}</span>
            </DropdownMenu.Item>

            <DropdownMenu.Separator className="my-1.5 h-px bg-line" />

            <DropdownMenu.Item
              onSelect={onLeave}
              className={MENU_ITEM_CLASSES}
            >
              <LogOut
                size={16}
                aria-hidden="true"
                className="text-ink-muted"
              />
              <span>{COPY.controls.backToMainPage}</span>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <RevealConfirm
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={onReveal}
        returnFocusRef={triggerRef}
      />
    </>
  );
}
