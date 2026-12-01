'use client';

/**
 * Simulation state of the design studio, shared by the 3D view (which runs the drapes) and the
 * 2D editor (which shows the state in its status strip):
 *   live   — every pattern edit re-drapes with the fast preview (Space toggles)
 *   paused — edits don't drape; the last drape stays on screen, marked out of date
 * "Drape (fine)" runs one full-quality drape in the background (Cancel lives in the 3D view).
 */

import { useEffect, useSyncExternalStore } from 'react';
import { singleKeyShortcutsEnabled } from './commands';
import type { DrapeStatus } from './cloth/physicsDrape';

export interface StudioSimState {
  live: boolean;
  /** Incremented to request one fine drape. */
  fineRequest: number;
  status: DrapeStatus;
  /** The 3D garment is from an older version of the pattern. */
  stale: boolean;
}

let state: StudioSimState = { live: true, fineRequest: 0, status: { state: 'off' }, stale: false };
const listeners = new Set<() => void>();
const emit = (next: Partial<StudioSimState>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};

export const studioSim = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setLive: (live: boolean) => emit({ live }),
  toggleLive: () => emit({ live: !state.live }),
  requestFine: () => emit({ fineRequest: state.fineRequest + 1 }),
  setStatus: (status: DrapeStatus) => emit({ status }),
  setStale: (stale: boolean) => {
    if (stale !== state.stale) emit({ stale });
  },
};

const initial = state;
export function useStudioSim(): StudioSimState {
  return useSyncExternalStore(studioSim.subscribe, studioSim.get, () => initial);
}

/** Space toggles live simulation (CLO / Marvelous / Style3D convention). Mount once per studio. */
export function useStudioSimHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (!singleKeyShortcutsEnabled()) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, button, [contenteditable="true"], [role="radio"], [role="tab"]')) return;
      e.preventDefault();
      studioSim.toggleLive();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
