// File: ColumnsDialog.tsx
// Path: src/components/data-table/ColumnsDialog.tsx
//
// CASPA's "Choose columns" window (view_spoc_csr_dashboard.php L16057): every column with a tick,
// Show all, Reset to default, Done. A tick shows or hides a column where it stands; moving columns,
// templates and role access stay in the column bar, one click away ("Arrange columns").

'use client';

import { useState } from 'react';
import type { Table } from '@tanstack/react-table';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { TableController } from './useTableState';

const SKIP = new Set(['__select', '__actions']);

export function ColumnsDialog<T>({
  table,
  controller,
  open,
  onOpenChange,
  onArrange,
}: {
  table: Table<T>;
  controller: TableController;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** opens the column bar: drag to move, templates, who may see what */
  onArrange: () => void;
}) {
  const [find, setFind] = useState('');
  const all = table.getAllLeafColumns().filter(c => !SKIP.has(c.id));
  const labelOf = (c: (typeof all)[number]) => c.columnDef.meta?.label ?? c.id;
  const q = find.trim().toLowerCase();
  const list = all.filter(c => !q || labelOf(c).toLowerCase().includes(q));
  const shown = all.filter(c => c.getIsVisible()).length;
  const close = (o: boolean) => {
    if (!o) setFind('');
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 flex-row flex-wrap items-center gap-3 border-b px-5 py-4 pr-14">
          <div className="mr-auto">
            <DialogTitle>Choose columns</DialogTitle>
            <DialogDescription className="tabular">
              {shown} of {all.length} columns shown
            </DialogDescription>
          </div>
          <div className="relative w-52">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={find}
              onChange={e => setFind(e.target.value)}
              placeholder="Find a column…"
              aria-label="Find a column"
              className="h-9 pl-8"
            />
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto px-5 py-4 sm:grid-cols-3">
          {list.map(c => (
            <label
              key={c.id}
              className="flex min-h-9 min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-[13px] hover:bg-muted/60 has-disabled:cursor-default"
              title={c.columnDef.meta?.locked ? 'Always shown' : undefined}
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-amber-600"
                checked={c.getIsVisible()}
                disabled={!!c.columnDef.meta?.locked}
                onChange={e => c.toggleVisibility(e.target.checked)}
              />
              <span className="truncate">{labelOf(c)}</span>
            </label>
          ))}
          {!list.length && (
            <p className="col-span-full py-6 text-center text-sm text-muted-foreground">
              No column matches “{find}”.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-5 py-3">
          <Button
            className="bg-red-600 text-white hover:bg-red-700"
            onClick={() =>
              table.setColumnVisibility(v => ({
                ...v,
                ...Object.fromEntries(all.map(c => [c.id, true])),
              }))
            }
          >
            Show all
          </Button>
          <Button
            className="bg-red-600 text-white hover:bg-red-700"
            onClick={controller.actions.resetColumns}
          >
            ↺ Reset to default
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              close(false);
              onArrange();
            }}
          >
            Arrange columns
          </Button>
          <Button
            className="ml-auto bg-amber-600 text-white hover:bg-amber-700"
            onClick={() => close(false)}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
