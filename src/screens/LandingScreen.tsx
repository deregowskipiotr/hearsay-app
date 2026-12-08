import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import { isValidCode, normalizeCode } from '@/domain/codes';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { navigate, roomPath } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';

export function LandingScreen() {
  const headingRef = useFocusOnPhaseChange('landing');
  const createRoom = useRoomStore((state) => state.createRoom);
  const joinRoom = useRoomStore((state) => state.joinRoom);
  const leave = useRoomStore((state) => state.leave);
  const clearError = useRoomStore((state) => state.clearError);
  const storeError = useRoomStore((state) => state.error);

  useEffect(() => {
    const state = useRoomStore.getState();
    if (state.room !== null) {
      leave();
    } else if (state.error !== null) {
      clearError();
    }
  }, [leave, clearError]);

  const [codeInput, setCodeInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleStartRoom = async (): Promise<void> => {
    if (busy) {
      return;
    }
    setValidationError(null);
    setBusy(true);
    try {
      const created = await createRoom();
      if (created !== null) {
        navigate(roomPath(created.code));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (busy) {
      return;
    }

    const normalized = normalizeCode(codeInput);
    if (!isValidCode(normalized)) {
      setValidationError(COPY.landing.invalidCode);
      return;
    }

    setValidationError(null);
    setCodeInput(normalized);
    setBusy(true);
    try {
      const joined = await joinRoom(normalized);
      if (joined !== null) {
        navigate(roomPath(joined.code));
      }
    } finally {
      setBusy(false);
    }
  };

  const errorMessage =
    validationError ?? (storeError !== null ? COPY.errors[storeError] : null);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-8 py-12">
      <header className="border-b border-rule pb-8">
        <h1
          ref={headingRef}
          tabIndex={-1}
          style={{ fontStretch: '94%' }}
          className="font-display text-headline leading-[1.06] font-medium tracking-tight text-ink focus:outline-none"
        >
          {COPY.wordmark}
        </h1>
        <p className="mt-4 max-w-[54ch] font-body text-secret leading-snug text-ink-muted">
          {COPY.landing.tagline}
        </p>
      </header>

      <div className="surface-obsidian mt-8 space-y-7 rounded-lg p-7 sm:p-8">
        <div>
          <Button
            variant="primary"
            size="lg"
            disabled={busy}
            onClick={() => void handleStartRoom()}
          >
            {COPY.landing.startRoom}
          </Button>
        </div>

        <div className="border-t border-line pt-7">
          <p className="font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
            {COPY.landing.joinDivider}
          </p>

          <form
            onSubmit={(event) => void handleJoinSubmit(event)}
            noValidate
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div className="flex flex-col gap-2">
              <label
                htmlFor="room-code-input"
                className="font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle"
              >
                {COPY.landing.codeLabel}
              </label>
              <input
                id="room-code-input"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={codeInput}
                onChange={(event) => {
                  setCodeInput(event.target.value.toUpperCase());
                  if (validationError !== null) {
                    setValidationError(null);
                  }
                }}
                placeholder={COPY.landing.codePlaceholder}
                className="input-obsidian min-h-11 w-56 rounded-md px-4 font-mono text-body uppercase tracking-[0.16em] text-ink placeholder:text-ink-subtle/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              />
            </div>

            <Button type="submit" variant="secondary" size="md" disabled={busy}>
              {COPY.landing.join}
            </Button>
          </form>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="mt-4 min-h-6 font-body text-body text-ink-muted"
          >
            {errorMessage}
          </div>
        </div>
      </div>
    </div>
  );
}
