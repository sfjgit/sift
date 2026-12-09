// File: model.ts
// Path: src/features/workspace/model.ts
//
// The workspace (25 Nov 2026): boards of resizable panes on the Dashboard. A board = columns side by side;
// a column = panes stacked; each pane shows one widget. Panes talk through one shared selection (the
// client / SPOC picked, the SPOCs being compared) — nothing jumps to another page; right-click → Open
// page is the way out. Boards are saved per person on the server (a hidden saved view, module "workspace").

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { viewsApi } from '@/lib/api/endpoints';

export type WidgetKind =
  | 'clients'
  | 'spocs'
  | 'activity'
  | 'client'
  | 'spoc'
  | 'compare'
  | 'tasks'
  | 'notes'
  | 'ai'
  /** any screen of the app, with all its features (shown in a frame) */
  | 'page';

export interface Pane {
  id: string;
  kind: WidgetKind;
  /** % of its column's height */
  size: number;
  /** kind "page": which screen — a path, or "@client" / "@spoc" (the picked one's page) */
  route?: string;
}
export interface Column {
  id: string;
  /** % of the board's width */
  size: number;
  panes: Pane[];
}
export interface Board {
  id: string;
  name: string;
  columns: Column[];
}

const uid = () => Math.random().toString(36).slice(2, 10);
export const newPane = (kind: WidgetKind, size = 50, route?: string): Pane => ({
  id: uid(),
  kind,
  size,
  ...(route && { route }),
});

/** the boards everyone starts with */
export const STARTER_BOARDS = (): Board[] => [
  {
    id: uid(),
    name: 'My day',
    columns: [
      { id: uid(), size: 34, panes: [newPane('clients', 60), newPane('tasks', 40)] },
      { id: uid(), size: 33, panes: [newPane('client', 55), newPane('activity', 45)] },
      { id: uid(), size: 33, panes: [newPane('spocs', 55), newPane('spoc', 45)] },
    ],
  },
  {
    id: uid(),
    name: 'Compare SPOCs',
    columns: [
      { id: uid(), size: 35, panes: [newPane('spocs', 100)] },
      { id: uid(), size: 65, panes: [newPane('compare', 65), newPane('ai', 35)] },
    ],
  },
  {
    id: uid(),
    name: 'Full pages',
    columns: [
      { id: uid(), size: 50, panes: [newPane('page', 100, '/clients')] },
      { id: uid(), size: 50, panes: [newPane('page', 100, '/spocs')] },
    ],
  },
];
export const newBoard = (name: string): Board => ({
  id: uid(),
  name,
  columns: [
    { id: uid(), size: 50, panes: [newPane('clients', 100)] },
    { id: uid(), size: 50, panes: [newPane('client', 100)] },
  ],
});

// ── what is picked — shared by every pane ────────────────────────────────────
interface Selection {
  clientId: string | null;
  clientName: string | null;
  spocId: string | null;
  compare: string[];
  pickClient: (id: string | null, name?: string | null) => void;
  pickSpoc: (id: string | null) => void;
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
}
export const useSelection = create<Selection>(set => ({
  clientId: null,
  clientName: null,
  spocId: null,
  compare: [],
  pickClient: (id, name = null) => set({ clientId: id, clientName: name }),
  pickSpoc: id => set({ spocId: id }),
  toggleCompare: id =>
    set(s => ({
      compare: s.compare.includes(id)
        ? s.compare.filter(x => x !== id)
        : [...s.compare, id].slice(-4),
    })),
  clearCompare: () => set({ compare: [] }),
}));

// ── saved per person ────────────────────────────────────────────────────────
const MODULE = 'workspace';
const NAME = '__boards';
type Saved = {
  boards: Board[];
  active: string;
  /** starter boards already offered (so a deleted one doesn't come back) */
  offered?: string[];
};

export function useBoards() {
  const qc = useQueryClient();
  const { data: views, isLoading } = useQuery({
    queryKey: ['views', MODULE],
    queryFn: () => viewsApi.list<Saved>(MODULE),
    staleTime: Infinity,
  });
  const row = views?.find(v => v.isOwner && v.name === NAME) ?? null;
  const [state, setState] = useState<Saved | null>(null);
  const rowId = useRef<string | null>(null);

  // first load: the saved boards, or the starters
  useEffect(() => {
    if (isLoading || state) return;
    rowId.current = row?.id ?? null;
    const saved = row?.config as Saved | undefined;
    let boards = saved?.boards?.length ? saved.boards : STARTER_BOARDS();
    // starter boards added after someone saved theirs come in once (they can delete them)
    const seen = new Set(saved?.offered ?? []);
    const missing = saved?.boards?.length
      ? STARTER_BOARDS().filter(b => !seen.has(b.name) && !boards.some(x => x.name === b.name))
      : [];
    if (missing.length) boards = [...boards, ...missing];
    // one-time start from what the server has
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({
      boards,
      offered: STARTER_BOARDS().map(b => b.name),
      active:
        saved?.active && boards.some(b => b.id === saved.active) ? saved.active : boards[0]!.id,
    });
  }, [isLoading, row, state]);

  // save a moment after the last change
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = useCallback(
    (next: Saved) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        try {
          if (rowId.current) await viewsApi.update(rowId.current, { config: next });
          else {
            const v = await viewsApi.create({
              module: MODULE,
              name: NAME,
              config: next,
              isDefault: false,
              isShared: false,
            });
            rowId.current = v.id;
          }
          void qc.invalidateQueries({ queryKey: ['views', MODULE] });
        } catch {
          /* kept on screen; the next change retries */
        }
      }, 800);
    },
    [qc]
  );

  const update = useCallback(
    (fn: (s: Saved) => Saved) =>
      setState(cur => {
        if (!cur) return cur;
        const next = fn(cur);
        persist(next);
        return next;
      }),
    [persist]
  );

  return { state, update, loading: !state };
}
