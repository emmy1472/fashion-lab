'use client';

/**
 * Command registry for the studio's Ctrl/Cmd+K palette.
 * Each panel registers a getter for its current commands (read when the palette opens, so
 * commands always act on the latest state). Keywords carry the terms designers know from
 * other pattern CAD tools ("simulate", "segment sewing", "edit point", "clone as symmetric"…).
 */

import { useEffect, useRef } from 'react';

export interface Command {
  id: string;
  title: string;
  group: string;
  keywords?: string[];
  shortcut?: string;
  /** shown greyed out, e.g. "Select a piece first" */
  disabledReason?: string;
  run: () => void;
}

type Getter = () => Command[];
const sources = new Map<string, Getter>();

export function collectCommands(): Command[] {
  const out: Command[] = [];
  for (const get of sources.values()) {
    try {
      out.push(...get());
    } catch {
      /* a panel mid-unmount: skip its commands */
    }
  }
  return out;
}

/** Registers this component's commands for as long as it is mounted. */
export function useRegisterCommands(source: string, get: Getter) {
  const ref = useRef(get);
  useEffect(() => {
    ref.current = get; // latest closures, read when the palette opens
  });
  useEffect(() => {
    sources.set(source, () => ref.current());
    return () => {
      sources.delete(source);
    };
  }, [source]);
}

// ───────────── search ─────────────

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** Every query word must start some word of the title/keywords/group. Higher = better. */
export function scoreCommand(c: Command, query: string): number {
  const q = words(query);
  if (!q.length) return 1;
  const title = words(c.title);
  const extra = [...(c.keywords ?? []).flatMap(words), ...words(c.group)];
  let score = 0;
  for (const w of q) {
    if (title.some((t) => t === w)) score += 4;
    else if (title.some((t) => t.startsWith(w))) score += 3;
    else if (extra.some((t) => t === w)) score += 2;
    else if (extra.some((t) => t.startsWith(w))) score += 1;
    else return 0;
  }
  if (c.title.toLowerCase().startsWith(query.trim().toLowerCase())) score += 2;
  return score;
}

// ───────────── recents (this browser) ─────────────

const RECENT_KEY = 'fashion-lab.palette.recent.v1';

export function recentCommandIds(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberCommand(id: string) {
  try {
    const next = [id, ...recentCommandIds().filter((x) => x !== id)].slice(0, 6);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: recents just don't persist */
  }
}

// ───────────── "faster way" hints ─────────────

const HINT_KEY = 'fashion-lab.hints.v1';

/**
 * Counts a slow-path use (e.g. clicking a tool button) and returns the hint text on the 2nd and
 * 3rd time only, so it teaches the shortcut without nagging. Returns null otherwise.
 */
export function fasterWay(key: string, hint: string): string | null {
  try {
    const counts = JSON.parse(window.localStorage.getItem(HINT_KEY) ?? '{}') as Record<string, number>;
    const n = (counts[key] ?? 0) + 1;
    counts[key] = n;
    window.localStorage.setItem(HINT_KEY, JSON.stringify(counts));
    return n === 2 || n === 3 ? `Faster: ${hint}` : null;
  } catch {
    return null;
  }
}

// ───────────── single-key shortcuts (can be turned off: WCAG 2.1.4) ─────────────

const SINGLE_KEY = 'fashion-lab.singleKeyShortcuts';
const prefListeners = new Set<() => void>();
let singleKeyCache: boolean | null = null;

/** Whether single-character shortcuts (V, Z, P, S, W, C, Space, ?) are on. Default on. */
export function singleKeyShortcutsEnabled(): boolean {
  if (singleKeyCache !== null) return singleKeyCache;
  try {
    singleKeyCache = window.localStorage.getItem(SINGLE_KEY) !== 'off';
  } catch {
    singleKeyCache = true;
  }
  return singleKeyCache;
}

export function setSingleKeyShortcuts(on: boolean) {
  singleKeyCache = on;
  try {
    window.localStorage.setItem(SINGLE_KEY, on ? 'on' : 'off');
  } catch {
    /* not persisted */
  }
  prefListeners.forEach((l) => l());
}

export function subscribeShortcutPrefs(l: () => void) {
  prefListeners.add(l);
  return () => {
    prefListeners.delete(l);
  };
}
