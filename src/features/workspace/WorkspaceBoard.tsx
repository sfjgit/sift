// File: WorkspaceBoard.tsx
// Path: src/features/workspace/WorkspaceBoard.tsx
//
// The workspace board (25 Nov 2026): boards as tabs; each board = resizable columns of resizable panes.
// "Edit layout": drag a pane by its grip onto another to swap them, change what a pane shows, split it,
// remove it, add / remove columns. Sizes and boards are saved per person (model.ts). Phone: one pane at
// a time with a switcher — side-by-side panes don't fit a phone.

'use client';

import { Fragment, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Group, Panel, Separator, type Layout } from 'react-resizable-panels';
import {
  Check,
  Columns2,
  GripVertical,
  LayoutGrid,
  Pencil,
  Plus,
  RotateCcw,
  Rows2,
  Trash2,
  X,
} from 'lucide-react';
import { useConfirm } from '@/components/common/ConfirmProvider';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import {
  STARTER_BOARDS,
  newBoard,
  newPane,
  useBoards,
  type Board,
  type Pane,
  type WidgetKind,
} from './model';
import { PAGE_ROUTES, WIDGETS, WIDGET_BODY } from './widgets';

const uid = () => Math.random().toString(36).slice(2, 10);

function PaneFrame({
  pane,
  edit,
  onKind,
  onRoute,
  onSplit,
  onRemove,
  canRemove,
}: {
  pane: Pane;
  edit: boolean;
  onKind: (k: WidgetKind) => void;
  /** Page panes: which screen */
  onRoute: (route: string) => void;
  onSplit: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const {
    setNodeRef: dragRef,
    listeners,
    attributes,
    isDragging,
  } = useDraggable({ id: pane.id, disabled: !edit });
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: pane.id, disabled: !edit });
  const W = WIDGETS[pane.kind];
  return (
    <div
      ref={dropRef}
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card transition-shadow',
        isOver && !isDragging && 'ring-2 ring-primary',
        isDragging && 'opacity-50'
      )}
    >
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b bg-[color-mix(in_oklch,var(--card),var(--primary)_6%)] px-2">
        {edit && (
          <span
            ref={dragRef}
            {...listeners}
            {...attributes}
            className="cursor-grab rounded p-0.5 text-muted-foreground hover:bg-accent active:cursor-grabbing"
            title="Drag onto another pane to swap"
          >
            <GripVertical className="size-4" />
          </span>
        )}
        <W.icon className="size-4 text-primary" />
        {edit ? (
          <select
            value={pane.kind}
            onChange={e => onKind(e.target.value as WidgetKind)}
            className="h-7 rounded-md border bg-card px-1 text-[13px] font-semibold"
            aria-label="What this pane shows"
          >
            {(Object.keys(WIDGETS) as WidgetKind[]).map(k => (
              <option key={k} value={k}>
                {WIDGETS[k].label}
              </option>
            ))}
          </select>
        ) : (
          <span className="truncate text-[13px] font-semibold" title={W.hint}>
            {W.label}
          </span>
        )}
        {pane.kind === 'page' && (
          <select
            value={pane.route ?? '/clients'}
            onChange={e => onRoute(e.target.value)}
            className="h-7 min-w-0 rounded-md border bg-card px-1 text-[13px]"
            aria-label="Which screen"
          >
            {PAGE_ROUTES.map(r => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        )}
        {edit && (
          <span className="ml-auto flex items-center gap-0.5">
            <button
              type="button"
              onClick={onSplit}
              className="rounded p-1 text-muted-foreground hover:bg-accent"
              title="Split: add a pane below"
            >
              <Rows2 className="size-3.5" />
            </button>
            {canRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                title="Remove this pane"
              >
                <X className="size-3.5" />
              </button>
            )}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1">{WIDGET_BODY[pane.kind](pane)}</div>
    </div>
  );
}

const sep = (vertical: boolean) =>
  cn(
    'group relative flex items-center justify-center transition-colors',
    vertical
      ? 'h-2 data-[separator=active]:bg-primary/20'
      : 'w-2 data-[separator=active]:bg-primary/20'
  );
const Grip = ({ vertical }: { vertical: boolean }) => (
  <span
    className={cn(
      'rounded-full bg-border transition-colors group-hover:bg-primary',
      vertical ? 'h-1 w-8' : 'h-8 w-1'
    )}
  />
);

export function WorkspaceBoard() {
  const phone = useIsPhone();
  const confirm = useConfirm();
  const { state, update, loading } = useBoards();
  const [edit, setEdit] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  if (loading || !state)
    return (
      <div className="grid flex-1 place-items-center text-muted-foreground">
        Loading your workspace…
      </div>
    );
  const board = state.boards.find(b => b.id === state.active) ?? state.boards[0]!;

  const setBoard = (fn: (b: Board) => Board) =>
    update(s => ({ ...s, boards: s.boards.map(b => (b.id === board.id ? fn(b) : b)) }));
  const setPane = (paneId: string, fn: (p: Pane) => Pane) =>
    setBoard(b => ({
      ...b,
      columns: b.columns.map(c => ({
        ...c,
        panes: c.panes.map(p => (p.id === paneId ? fn(p) : p)),
      })),
    }));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const all = board.columns.flatMap(c => c.panes);
    const a = all.find(p => p.id === active.id);
    const o = all.find(p => p.id === over.id);
    if (!a || !o) return;
    // swap what the two panes show (their places and sizes stay)
    setBoard(b => ({
      ...b,
      columns: b.columns.map(c => ({
        ...c,
        panes: c.panes.map(p =>
          p.id === a.id ? { ...p, kind: o.kind } : p.id === o.id ? { ...p, kind: a.kind } : p
        ),
      })),
    }));
  };

  const totalPanes = board.columns.reduce((n, c) => n + c.panes.length, 0);

  // ── board tabs ──
  const tabs = (
    <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto">
      {state.boards.map(b => (
        <div key={b.id} className="flex shrink-0 items-center">
          {renaming === b.id ? (
            <input
              autoFocus
              defaultValue={b.name}
              maxLength={40}
              onBlur={e => {
                const name = e.target.value.trim() || b.name;
                update(s => ({
                  ...s,
                  boards: s.boards.map(x => (x.id === b.id ? { ...x, name } : x)),
                }));
                setRenaming(null);
              }}
              onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className="h-8 w-36 rounded-lg border px-2 text-[13px]"
            />
          ) : (
            <button
              type="button"
              onClick={() => update(s => ({ ...s, active: b.id }))}
              onDoubleClick={() => setRenaming(b.id)}
              title="Double-click to rename"
              className={cn(
                'h-8 rounded-lg px-3 text-[13px] font-semibold transition-colors',
                b.id === board.id
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-foreground/75 hover:bg-accent'
              )}
            >
              {b.name}
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          const nb = newBoard(`Board ${state.boards.length + 1}`);
          update(s => ({ boards: [...s.boards, nb], active: nb.id }));
          setEdit(true);
        }}
        className="grid size-8 shrink-0 place-items-center rounded-lg border border-dashed text-muted-foreground hover:border-primary hover:text-primary"
        title="New board"
      >
        <Plus className="size-4" />
      </button>
      {!phone && (
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {edit && (
            <>
              <button
                type="button"
                onClick={() =>
                  setBoard(b => ({
                    ...b,
                    columns: [
                      ...b.columns,
                      { id: uid(), size: 30, panes: [newPane('notes', 100)] },
                    ],
                  }))
                }
                className="flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-[12.5px] font-medium hover:border-primary"
              >
                <Columns2 className="size-3.5" /> Add column
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (
                    state.boards.length > 1 &&
                    (await confirm({
                      title: `Delete “${board.name}”?`,
                      destructive: true,
                      confirmLabel: 'Delete board',
                    }))
                  )
                    update(s => {
                      const boards = s.boards.filter(b => b.id !== board.id);
                      return { boards, active: boards[0]!.id };
                    });
                }}
                disabled={state.boards.length < 2}
                className="flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-[12.5px] font-medium hover:border-destructive hover:text-destructive disabled:opacity-40"
              >
                <Trash2 className="size-3.5" /> Delete board
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (
                    await confirm({
                      title: 'Back to the starter boards?',
                      description: 'Your boards are replaced by “My day” and “Compare SPOCs”.',
                      confirmLabel: 'Reset',
                    })
                  ) {
                    const boards = STARTER_BOARDS();
                    update(() => ({ boards, active: boards[0]!.id }));
                  }
                }}
                className="flex h-8 items-center gap-1 rounded-lg border bg-card px-2.5 text-[12.5px] font-medium hover:border-primary"
              >
                <RotateCcw className="size-3.5" /> Reset
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setEdit(e => !e)}
            className={cn(
              'flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold',
              edit ? 'bg-primary text-primary-foreground' : 'border bg-card hover:border-primary'
            )}
          >
            {edit ? <Check className="size-3.5" /> : <Pencil className="size-3.5" />}
            {edit ? 'Done' : 'Edit layout'}
          </button>
        </span>
      )}
    </div>
  );

  // ── phone: one pane at a time ──
  if (phone) {
    const panes = board.columns.flatMap(c => c.panes);
    const cur = panes.find(p => p.id === mobilePane) ?? panes[0]!;
    return (
      <div className="flex flex-col gap-2">
        {tabs}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {panes.map(p => {
            const W = WIDGETS[p.kind];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setMobilePane(p.id)}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium',
                  p.id === cur.id ? 'border-primary bg-primary/10 text-primary' : 'bg-card'
                )}
              >
                <W.icon className="size-3.5" /> {W.label}
              </button>
            );
          })}
        </div>
        <div className="h-[calc(100svh-17rem)] min-h-[22rem]">
          <PaneFrame
            pane={cur}
            edit={false}
            onKind={() => {}}
            onRoute={r => setPane(cur.id, x => ({ ...x, route: r }))}
            onSplit={() => {}}
            onRemove={() => {}}
            canRemove={false}
          />
        </div>
      </div>
    );
  }

  // ── desktop: resizable columns of resizable panes ──
  return (
    <div
      className={cn('flex min-h-0 flex-1 flex-col gap-2', edit && '[&_iframe]:pointer-events-none')}
    >
      {/* a screen in a pane swallows the mouse: let go of it while a divider is dragged */}
      <style>{'body:has([data-separator="active"]) iframe{pointer-events:none}'}</style>
      {tabs}
      {edit && (
        <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <LayoutGrid className="size-3.5" /> Drag a pane by{' '}
          <GripVertical className="inline size-3.5" /> onto another to swap · pick what a pane shows
          from its title · drag the bars between panes to resize.
        </p>
      )}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <Group
          key={board.id + board.columns.map(c => c.id).join()}
          orientation="horizontal"
          className="min-h-[24rem] flex-1"
          defaultLayout={Object.fromEntries(board.columns.map(c => [c.id, c.size])) as Layout}
          onLayoutChanged={l =>
            setBoard(b => ({
              ...b,
              columns: b.columns.map(c => ({ ...c, size: l[c.id] ?? c.size })),
            }))
          }
        >
          {board.columns.map((col, ci) => (
            <Fragment key={col.id}>
              {ci > 0 && (
                <Separator className={sep(false)}>
                  <Grip vertical={false} />
                </Separator>
              )}
              <Panel id={col.id} minSize="12%">
                <div className="flex h-full flex-col">
                  {edit && board.columns.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBoard(b => ({ ...b, columns: b.columns.filter(c => c.id !== col.id) }))
                      }
                      className="mb-1 self-end rounded px-1.5 text-[11.5px] text-muted-foreground hover:text-destructive"
                    >
                      Remove column
                    </button>
                  )}
                  <Group
                    key={col.panes.map(p => p.id).join()}
                    orientation="vertical"
                    className="min-h-0 flex-1"
                    defaultLayout={Object.fromEntries(col.panes.map(p => [p.id, p.size])) as Layout}
                    onLayoutChanged={l =>
                      setBoard(b => ({
                        ...b,
                        columns: b.columns.map(c =>
                          c.id === col.id
                            ? { ...c, panes: c.panes.map(p => ({ ...p, size: l[p.id] ?? p.size })) }
                            : c
                        ),
                      }))
                    }
                  >
                    {col.panes.map((p, pi) => (
                      <Fragment key={p.id}>
                        {pi > 0 && (
                          <Separator className={sep(true)}>
                            <Grip vertical />
                          </Separator>
                        )}
                        <Panel id={p.id} minSize="12%">
                          <PaneFrame
                            pane={p}
                            edit={edit}
                            canRemove={totalPanes > 1}
                            onKind={k =>
                              setPane(p.id, x => ({
                                ...x,
                                kind: k,
                                ...(k === 'page' && !x.route && { route: '/clients' }),
                              }))
                            }
                            onRoute={r => setPane(p.id, x => ({ ...x, route: r }))}
                            onSplit={() =>
                              setBoard(b => ({
                                ...b,
                                columns: b.columns.map(c => {
                                  if (c.id !== col.id) return c;
                                  const panes = [...c.panes];
                                  const half = p.size / 2;
                                  panes.splice(pi, 1, { ...p, size: half }, newPane('notes', half));
                                  return { ...c, panes };
                                }),
                              }))
                            }
                            onRemove={() =>
                              setBoard(b => ({
                                ...b,
                                columns: b.columns
                                  .map(c =>
                                    c.id === col.id
                                      ? { ...c, panes: c.panes.filter(x => x.id !== p.id) }
                                      : c
                                  )
                                  .filter(c => c.panes.length),
                              }))
                            }
                          />
                        </Panel>
                      </Fragment>
                    ))}
                  </Group>
                </div>
              </Panel>
            </Fragment>
          ))}
        </Group>
      </DndContext>
    </div>
  );
}
