import type { Slot } from '@/domain/types';

function assertNever(value: never): never {
  throw new Error(`Unexpected slot: ${String(value)}`);
}

export function roleFor(slot: Slot, editionIndex: number): Slot {
  const isEvenEdition = Math.abs(editionIndex) % 2 === 0;

  switch (slot) {
    case 'a':
      return isEvenEdition ? 'a' : 'b';
    case 'b':
      return isEvenEdition ? 'b' : 'a';
    default:
      return assertNever(slot);
  }
}
