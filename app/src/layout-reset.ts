import type { Placement } from './types/apartment';

export interface ResetSnapshot {
  apartmentId: string;
  pieces: Placement[];
  savedRaw?: string | null;
}

type LayoutStorage = Pick<Storage, 'getItem' | 'removeItem' | 'setItem'>;

export function resetSavedLayout(storage: LayoutStorage, key: string, snapshot: ResetSnapshot) {
  const savedRaw = storage.getItem(key);
  storage.removeItem(key);
  return { ...snapshot, savedRaw };
}

export function undoSavedLayoutReset(storage: LayoutStorage, key: string, { savedRaw }: ResetSnapshot) {
  if (savedRaw === null) storage.removeItem(key);
  else if (savedRaw !== undefined) storage.setItem(key, savedRaw);
}
