import { describe, expect, it } from 'vitest';

import {
  DISCONNECT_GRACE_MS,
  evaluateDisconnectGuard,
} from '@/hooks/useDisconnectGuard';

describe('evaluateDisconnectGuard', () => {
  it('returns none outside scenario phase', () => {
    expect(
      evaluateDisconnectGuard({
        phase: 'lobby',
        timerStatus: 'idle',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: 0,
        nowMs: 10_000,
      }),
    ).toEqual({ type: 'none' });

    expect(
      evaluateDisconnectGuard({
        phase: 'reveal',
        timerStatus: 'idle',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: 0,
        nowMs: 10_000,
      }),
    ).toEqual({ type: 'none' });
  });

  it('waits until 5 seconds of partner offline time while running, then pauses with reason disconnect', () => {
    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: null,
        nowMs: 1_000,
      }),
    ).toEqual({ type: 'wait', delayMs: DISCONNECT_GRACE_MS });

    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: 1_000,
        nowMs: 3_500,
      }),
    ).toEqual({ type: 'wait', delayMs: 2_500 });

    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: 1_000,
        nowMs: 6_000,
      }),
    ).toEqual({ type: 'pause', reason: 'disconnect' });
  });

  it('does not pause during reading (idle) when partner is offline', () => {
    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'idle',
        pauseReason: null,
        partnerOnline: false,
        partnerOfflineSinceMs: 0,
        nowMs: 20_000,
      }),
    ).toEqual({ type: 'none' });
  });

  it('resumes when partner returns and pauseReason is disconnect, but never overrides manual pause', () => {
    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'paused',
        pauseReason: 'disconnect',
        partnerOnline: true,
        partnerOfflineSinceMs: null,
        nowMs: 10_000,
      }),
    ).toEqual({ type: 'resume' });

    expect(
      evaluateDisconnectGuard({
        phase: 'scenario',
        timerStatus: 'paused',
        pauseReason: 'manual',
        partnerOnline: true,
        partnerOfflineSinceMs: null,
        nowMs: 10_000,
      }),
    ).toEqual({ type: 'none' });
  });
});
