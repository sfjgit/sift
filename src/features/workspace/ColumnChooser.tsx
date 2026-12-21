// File: ColumnChooser.tsx
// Path: src/features/workspace/ColumnChooser.tsx
//
// CASPA's "Columns" button (16 Dec 2026).
//
// Pick which of the roster's columns are on screen. The choice lives in the URL, so a view
// someone assembled is a link they can send — which is the whole reason this screen can replace
// a stack of dialogs.
//
// Order matters and is kept: ticking a column appends it to the right of the grid, so people
// can build the spread they want rather than accept ours.

'use client';

import { useState } from 'react';
import { Columns3, RotateCcw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { usePermissions } from '@/features/auth/usePermissions';
import { ColumnAccessEditor } from '@/features/columnAccess/ColumnAccessEditor';
import { useHiddenColumns } from '@/features/columnAccess/useHiddenColumns';
import { ALL_COLUMNS, COLUMN_GROUPS, DEFAULT_COLUMNS } from './columns';

// SL4 — CASPA hid Client Category, CSR spent, Client ID and SPOC ID from everyone but admins and the
// developers (view_spoc_csr_dashboard.php stripSensitiveFields). Here an admin picks, per role, which
// roster columns that role may not see; the server then leaves them out of the list and the CSV too.
export const WS_ACCESS_TABLE = 'workspace';

export function ColumnChooser({
  value,
  onChange,
}: {
  value: string[];
  onChange: (keys: string[]) => void;
}) {
  const on = new Set(value);
  const { can } = usePermissions();
  const { hidden } = useHiddenColumns(WS_ACCESS_TABLE);
  const [accessOpen, setAccessOpen] = useState(false);
  const allowed = ALL_COLUMNS.filter(c => !hidden.includes(c.key));
  // ticking appends (so the new column lands on the right); unticking keeps the rest in order
  const toggle = (key: string) =>
    onChange(on.has(key) ? value.filter(k => k !== key) : [...value, key]);

  const isDefault =
    value.length === DEFAULT_COLUMNS.length && value.every((k, i) => k === DEFAULT_COLUMNS[i]);

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <Columns3 />
            Columns
            <span className="ml-0.5 rounded-full bg-muted px-1.5 text-[11px] tabular">
              {value.length}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 overflow-hidden bg-popover p-0">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-medium">Columns on screen</span>
            {can('roles.assign_permissions') && (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                title="Which roles may not see which columns"
                onClick={() => setAccessOpen(true)}
              >
                <ShieldCheck /> Access
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              disabled={isDefault}
              onClick={() => onChange([...DEFAULT_COLUMNS])}
            >
              <RotateCcw /> Reset
            </Button>
          </div>
          <ScrollArea className="h-[22rem] bg-popover">
            <div className="flex flex-col gap-0.5 p-2">
              {COLUMN_GROUPS.map(group => {
                const cols = allowed.filter(c => c.group === group);
                if (!cols.length) return null;
                return (
                  <div key={group} className="mb-1">
                    <p className="px-1.5 py-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {group}
                    </p>
                    {cols.map(c => (
                      <label
                        key={c.key}
                        className="flex cursor-pointer items-center gap-2 rounded-sm px-1.5 py-1 text-sm hover:bg-muted/60"
                      >
                        <Checkbox
                          checked={on.has(c.key)}
                          onCheckedChange={() => toggle(c.key)}
                          aria-label={c.label}
                        />
                        <span className="truncate">{c.label}</span>
                        {c.sort && (
                          <span className="ml-auto text-[10px] text-muted-foreground">
                            sortable
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
      {accessOpen && (
        <Dialog open onOpenChange={o => !o && setAccessOpen(false)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Column access: SPOC roster</DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">
              A column a role can’t see is also left out of what the server sends and of the CSV.
              CASPA hid Category, CSR spent, Client ID and SPOC ID from everyone but admins and
              developers.
            </p>
            <ColumnAccessEditor
              table={WS_ACCESS_TABLE}
              columns={ALL_COLUMNS.map(c => ({
                id: c.key,
                label: c.label,
                group: c.group,
                tone: 'slate' as const,
              }))}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
