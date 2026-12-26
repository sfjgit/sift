// File: InlineEdit.tsx
// Path: src/features/workspace/InlineEdit.tsx
//
// TYPING INTO THE GRID (17 Dec 2026).
//
// CASPA's `spocs_update` endpoint, its `$EDITABLE_FIELDS` whitelist, its
// `handleUpdate` with an ownership re-check, and the whole client-side editing
// machinery are all present in combined_spoc_dashboard.php — and all switched
// off. `$EDITABLE_FIELDS = []` on line 462 and `const EDITABLE_FIELDS = []` on
// line 14724, each with a comment saying the table is read-only. Every field
// therefore 403s. SCOPE.md §4.1 marks it REDESIGN: "Dead in CASPA. We make it
// real."
//
// Three things make ours real rather than a text box that POSTs:
//
//  1. THE FILL-ONLY RULE. The backend (editLock.service.ts) lets anyone with
//     spocs.update fill an EMPTY field, but only a super admin change one that
//     already holds a value. That is not an error case to discover by typing —
//     a locked cell never offers a pencil, and says why on hover.
//
//  2. ONE ROW MOVES, THE GRID DOESN'T. A save patches that row inside the
//     cached page. No refetch, so your scroll position, your page and your
//     ticked rows all survive. Only the counts are invalidated, because an
//     e-mail that was blank a second ago changes "Missing e-mail".
//
//  3. IT PUTS THE OLD VALUE BACK. The row is updated optimistically; if the
//     server refuses, the previous page object is restored and the message is
//     the server's own, not "Something went wrong".
//
// Escape cancels, Enter saves, Tab moves between the two boxes of a Name cell,
// and clicking away saves — the thing a spreadsheet does, which is what people
// expect of a grid.

'use client';

import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Check, Pencil, X, Lock, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { spocHooks } from '@/hooks/queries';
import { spocsApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types/api';
import type { Spoc } from '@/types/crm';
import { readEdit, type ColumnEdit, type EditField } from './columns';

/** a filled value may only be changed by a super admin — mirrors assertFillOnly */
const isFilled = (s: Spoc, f: EditField) => readEdit(s, f).trim() !== '';

export const editLocked = (s: Spoc, edit: ColumnEdit, isSuperAdmin: boolean) =>
  !isSuperAdmin && edit.fields.some(f => isFilled(s, f));

/**
 * Patch one SPOC everywhere it is cached, without a refetch.
 *
 * The roster is cached per filter+page, and the same person can sit in several
 * of those at once (a second tab, the previous page still in cache). Walking
 * every spoc list query keeps them all honest; the alternative — invalidating —
 * would refetch the page under the user and lose their place.
 */
const patchCachedRow = (qc: ReturnType<typeof useQueryClient>, id: string, patch: EditPatch) => {
  qc.setQueriesData<Paginated<Spoc>>({ queryKey: spocHooks.keys.all }, old => {
    if (!old?.data?.some(r => r.id === id)) return old;
    // the cast is the firstName guard in save(): the patch never blanks it
    return { ...old, data: old.data.map(r => (r.id === id ? ({ ...r, ...patch } as Spoc) : r)) };
  });
};

/** the fields of one cell, as the API takes them: a value, or null to clear */
type EditPatch = { [K in EditField]?: string | null };

export function InlineCell({
  spoc,
  edit,
  canEdit,
  isSuperAdmin,
  onSaved,
  children,
}: {
  spoc: Spoc;
  edit: ColumnEdit;
  canEdit: boolean;
  isSuperAdmin: boolean;
  /** counts may have moved — filling a blank e-mail empties a gap chip */
  onSaved: () => void;
  children: React.ReactNode;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const first = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Escape and Cancel both unmount the inputs, and removing a focused element
  // fires blur — which is the same handler that saves. Without this flag,
  // cancelling would commit the very edit it was meant to throw away.
  const abandon = useRef(false);

  // focus the first box when the editor opens, and put the caret at the end
  useEffect(() => {
    if (!open) return;
    const el = first.current;
    if (!el) return;
    el.focus();
    // email / number boxes have no caret position to set — the browser throws (ticket #10)
    if (['text', 'search', 'tel', 'url', 'password'].includes(el.type))
      el.setSelectionRange(el.value.length, el.value.length);
  }, [open]);

  if (!canEdit) return <>{children}</>;

  const locked = editLocked(spoc, edit, isSuperAdmin);

  const start = () => {
    abandon.current = false;
    setDraft(edit.fields.map(f => readEdit(spoc, f)));
    setOpen(true);
  };

  const cancel = () => {
    abandon.current = true;
    setOpen(false);
  };

  const save = async () => {
    if (busy || abandon.current) return;
    const before = edit.fields.map(f => readEdit(spoc, f));
    const changed = edit.fields.some((_, i) => (draft[i] ?? '').trim() !== before[i]);
    if (!changed) {
      setOpen(false);
      return;
    }

    // first name is the one field the API will not take as empty
    const firstIdx = edit.fields.indexOf('firstName');
    if (firstIdx >= 0 && !(draft[firstIdx] ?? '').trim()) {
      toast.error('A SPOC needs a first name');
      return;
    }

    const patch: EditPatch = {};
    edit.fields.forEach((f, i) => {
      const v = (draft[i] ?? '').trim();
      // '' would fail the e-mail / URL validators; null is how the API clears a field
      patch[f] = v === '' ? null : v;
    });

    const snapshot = qc.getQueriesData<Paginated<Spoc>>({ queryKey: spocHooks.keys.all });
    setBusy(true);
    patchCachedRow(qc, spoc.id, patch);

    try {
      // firstName is the one field with no null: the guard above proved it has
      // a value, so it goes in only when it does, and the rest clear with null
      const { firstName, ...rest } = patch;
      await spocsApi.update(spoc.id, {
        ...rest,
        ...(firstName ? { firstName } : {}),
      });
      setOpen(false);
      onSaved();
      toast.success(`${edit.fields.length > 1 ? 'Name' : labelOf(edit.fields[0]!)} updated`);
    } catch (e) {
      // put the rows back exactly as they were, then say what the server said
      snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error(e instanceof Error ? e.message : 'Could not save that');
    } finally {
      setBusy(false);
    }
  };

  if (open) {
    return (
      <div
        ref={box}
        className="flex items-center gap-1"
        data-no-row-click
        onBlur={e => {
          // clicking the tick is a blur too — only close when focus truly leaves
          if (box.current?.contains(e.relatedTarget as Node | null)) return;
          void save();
        }}
        onKeyDown={e => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            cancel();
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            void save();
          }
        }}
      >
        {edit.fields.map((f, i) => (
          <Input
            key={f}
            ref={i === 0 ? first : undefined}
            type={edit.kind ?? 'text'}
            value={draft[i] ?? ''}
            disabled={busy}
            placeholder={edit.hints?.[i] ?? labelOf(f)}
            aria-label={edit.hints?.[i] ?? labelOf(f)}
            onChange={ev => setDraft(d => d.map((v, j) => (j === i ? ev.target.value : v)))}
            className={cn('h-7 px-1.5 text-sm', edit.width ?? 'w-[10rem]')}
          />
        ))}
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="text-muted-foreground hover:text-primary"
          aria-label="Save"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={busy}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Cancel"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (locked) {
    const notTheValue = (e: SyntheticEvent<HTMLElement>) =>
      !e.currentTarget.contains(e.target as Node) ||
      !!(e.target as Element).closest?.('[data-own-popup]');
    return (
      <Tooltip open={tip} onOpenChange={setTip}>
        <TooltipTrigger
          asChild
          // the lock hint is about the value: not over the WhatsApp / mail marks under it, and not
          // for focus or pointer moves inside the pop-up those marks open (a portal: React still
          // bubbles its events here) - else the hint floats over that pop-up and eats its Esc
          onPointerMove={e => {
            if (notTheValue(e)) {
              e.preventDefault();
              setTip(false);
            }
          }}
          onFocus={e => notTheValue(e) && e.preventDefault()}
        >
          <span className="group/cell inline-flex items-center gap-1">
            {children}
            <Lock className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover/cell:opacity-40" />
          </span>
        </TooltipTrigger>
        <TooltipContent>
          Already filled in — only a super admin can change it. You can fill empty fields.
        </TooltipContent>
      </Tooltip>
    );
  }

  const blank = edit.fields.every(f => !isFilled(spoc, f));

  return (
    <span
      className="group/cell inline-flex items-center gap-1"
      // a spreadsheet opens a cell on double-click, and the row opens the SPOC
      // on double-click — so without this, reaching for the editor navigates away
      onDoubleClick={e => {
        e.stopPropagation();
        start();
      }}
    >
      {children}
      <button
        type="button"
        data-no-row-click
        onClick={start}
        aria-label={blank ? `Add ${labelOf(edit.fields[0]!)}` : `Edit ${labelOf(edit.fields[0]!)}`}
        className={cn(
          'shrink-0 text-muted-foreground transition-opacity hover:text-primary',
          // an empty cell is the one worth advertising: anyone may fill it
          blank ? 'opacity-40' : 'opacity-0 group-hover/cell:opacity-60'
        )}
      >
        <Pencil className="h-3 w-3" />
      </button>
    </span>
  );
}

const LABELS: Record<EditField, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  designation: 'Designation',
  department: 'Department',
  seniority: 'Seniority',
  email: 'Email',
  phone: 'Mobile',
  phone2: 'Mobile 2',
  linkedinUrl: 'LinkedIn',
  state: 'State',
  district: 'District',
  city: 'City',
  pincode: 'Pincode',
  erp: 'ERP',
};

const labelOf = (f: EditField) => LABELS[f] ?? f;
