'use client';

/**
 * One selection shared by every view of the pattern (piece list, 2D canvas, 3D garment,
 * inspector, status strip) — select anywhere, it highlights everywhere.
 */

import { useSyncExternalStore } from 'react';

export interface PatternSelection {
  pieceId: string | null;
  edgeId: string | null;
}

let current: PatternSelection = { pieceId: null, edgeId: null };
const listeners = new Set<() => void>();

export const selectionStore = {
  get: () => current,
  set(next: Partial<PatternSelection>) {
    const merged = { ...current, ...next };
    // selecting another piece clears an edge that belongs to the previous one
    if (next.pieceId !== undefined && next.pieceId !== current.pieceId && next.edgeId === undefined) merged.edgeId = null;
    if (merged.pieceId === current.pieceId && merged.edgeId === current.edgeId) return;
    current = merged;
    for (const l of listeners) l();
  },
  clear() {
    selectionStore.set({ pieceId: null, edgeId: null });
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

const serverSnapshot: PatternSelection = { pieceId: null, edgeId: null };

export function useSelection(): PatternSelection {
  return useSyncExternalStore(selectionStore.subscribe, selectionStore.get, () => serverSnapshot);
}
