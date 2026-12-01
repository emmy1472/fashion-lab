'use client';

/**
 * Ctrl/Cmd+K command palette and the "?" keyboard shortcut sheet for the studio.
 * Mount once (in the studio workspace); panels add commands with useRegisterCommands.
 */

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  collectCommands,
  recentCommandIds,
  rememberCommand,
  scoreCommand,
  setSingleKeyShortcuts,
  singleKeyShortcutsEnabled,
  subscribeShortcutPrefs,
  useRegisterCommands,
  type Command,
} from '@/lib/production/commands';

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const paletteShortcut = () => (isMac() ? '⌘K' : 'Ctrl+K');

export function CommandPaletteHost() {
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  useRegisterCommands('palette', () => [
    {
      id: 'help.singleKeys',
      title: singleKeyShortcutsEnabled() ? 'Turn off single-key shortcuts' : 'Turn on single-key shortcuts',
      group: 'Accessibility',
      keywords: ['accessibility', 'a11y', 'screen reader', 'voice control', 'hotkeys', 'shortcuts', 'disable'],
      run: () => setSingleKeyShortcuts(!singleKeyShortcutsEnabled()),
    },
    { id: 'help.shortcuts', title: 'Keyboard shortcuts', group: 'Help', keywords: ['hotkeys', 'keys', 'cheat sheet', 'help'], shortcut: '?', run: () => setSheetOpen(true) },
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        setSheetOpen(false);
        setOpen((v) => !v);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && singleKeyShortcutsEnabled()) {
        e.preventDefault();
        setOpen(false);
        setSheetOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <>
      {open && <Palette onClose={() => setOpen(false)} />}
      {sheetOpen && <ShortcutSheet onClose={() => setSheetOpen(false)} />}
    </>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  // read once per opening: commands reflect the state at the moment the palette opened
  const [all] = useState<Command[]>(() => collectCommands());
  const [recent] = useState<string[]>(() => recentCommandIds());
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    if (!query.trim()) {
      const byId = new Map(all.map((c) => [c.id, c]));
      const rec = recent.map((id) => byId.get(id)).filter((c): c is Command => !!c && !c.disabledReason);
      const recIds = new Set(rec.map((c) => c.id));
      return [...rec.map((c) => ({ c, recent: true })), ...all.filter((c) => !recIds.has(c.id)).map((c) => ({ c, recent: false }))];
    }
    return all
      .map((c) => ({ c, s: scoreCommand(c, query) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || Number(!!a.c.disabledReason) - Number(!!b.c.disabledReason))
      .map(({ c }) => ({ c, recent: false }));
  }, [all, recent, query]);

  const run = (c: Command) => {
    if (c.disabledReason) return;
    rememberCommand(c.id);
    onClose();
    // after the dialog has closed and focus returned
    setTimeout(() => c.run(), 0);
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <Dialog onClose={onClose} title="Commands" className="max-w-xl" bodyClassName="p-0">
      <div className="text-sm">
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-label="Search commands"
          placeholder="Type a command — e.g. drape, sew, mirror, long sleeves…"
          className="w-full border-b border-line bg-transparent px-4 py-3 text-ink outline-none"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const r = results[active];
              if (r) run(r.c);
            }
          }}
        />
        <ul id={listId} ref={listRef} role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-y-auto p-1.5">
          {results.map(({ c, recent: isRecent }, i) => (
            <li
              key={c.id}
              id={`${listId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              aria-disabled={!!c.disabledReason}
              onMouseMove={() => setActive(i)}
              onClick={() => run(c)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md px-3 py-1.5',
                i === active ? 'bg-brand/10' : '',
                c.disabledReason && 'cursor-not-allowed opacity-50'
              )}
            >
              <span className="w-20 shrink-0 truncate text-xs text-muted">{isRecent ? 'Recent' : c.group}</span>
              <span className="min-w-0 flex-1 truncate text-ink">
                {c.title}
                {c.disabledReason && <span className="ml-2 text-xs text-muted">— {c.disabledReason}</span>}
              </span>
              {c.shortcut && <kbd className="shrink-0 rounded border border-line bg-surface px-1.5 font-mono text-[11px] text-ink-2">{c.shortcut}</kbd>}
            </li>
          ))}
          {!results.length && <li className="px-3 py-6 text-center text-ink-2">No matching command</li>}
        </ul>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">↑↓ to move · Enter to run · Esc to close · ? for all shortcuts</p>
      </div>
    </Dialog>
  );
}

const SHEET: { group: string; items: [string, string][] }[] = [
  { group: 'Anywhere in the studio', items: [[paletteShortcut(), 'Find any command'], ['?', 'This shortcut sheet'], ['Space', '3D: live / paused simulation'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo']] },
  {
    group: '2D pattern tools',
    items: [
      ['V or A', 'Select and move pieces'],
      ['Z', 'Points: edit points and edges'],
      ['P', 'Pen: draw a new piece'],
      ['S', 'Sew: join two edges'],
      ['W', 'Walk a seam, add notches'],
      ['C', 'Pin a review note'],
      ['Tab', 'Move between pieces'],
    ],
  },
  {
    group: 'Editing',
    items: [
      ['Arrows', 'Nudge 1 mm (Shift: 10 mm)'],
      ['Alt + drag', 'Place without snapping'],
      ['Delete', 'Delete the selected point or piece'],
      ['Enter', 'Pen: close the shape / place a typed length'],
      ['Esc', 'Cancel the current action'],
      ['Double-click edge', 'Points: add a point'],
    ],
  },
  { group: 'Typed values', items: [['42cm - 3mm', 'Units: mm, cm, m, in'], ['chest/4 + 1.5', 'Body measurements in formulas'], ['25cm@90', 'Pen: segment length @ angle']] },
];

function ShortcutSheet({ onClose }: { onClose: () => void }) {
  const singleKeys = useSyncExternalStore(subscribeShortcutPrefs, singleKeyShortcutsEnabled, () => true);
  return (
    <Dialog onClose={onClose} title="Keyboard shortcuts" className="max-w-2xl">
      <label className="mx-4 mt-4 flex items-start gap-2 rounded-lg bg-surface p-3 text-sm">
        <input type="checkbox" className="mt-0.5" checked={singleKeys} onChange={(e) => setSingleKeyShortcuts(e.target.checked)} />
        <span>
          <span className="font-medium text-ink">Single-key shortcuts</span>
          <span className="block text-ink-2">
            V, Z, P, S, W, C, Space and ?. Turn off if you use speech input or a screen reader; {paletteShortcut()} and the toolbar still reach every tool.
          </span>
        </span>
      </label>
      <div className="grid gap-5 p-4 text-sm sm:grid-cols-2">
        {SHEET.map((g) => (
          <section key={g.group}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g.group}</h3>
            <dl className="space-y-1">
              {g.items.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3">
                  <dt>
                    <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-[11px] text-ink">{k}</kbd>
                  </dt>
                  <dd className="text-right text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
