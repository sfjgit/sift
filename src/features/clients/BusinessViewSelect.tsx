// File: BusinessViewSelect.tsx
// Path: src/features/clients/BusinessViewSelect.tsx
//
// Which line of business the clients list is arranged for: All clients · CSR · B2B · B2G · B2I.
// Picking one sets the list filter (business unit / CSR service line) and that view's columns — the
// user's own "My default" for it when they saved one, else our Standard. What each view shows, and
// what a record is called in it, lives in businessViews.ts. The filter is a normal list filter — it
// shows as a chip, stays in the link and saves with templates.

'use client';

import { Check, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { TableController } from '@/components/data-table';
import { useMyDefault } from '@/components/data-table/useMyDefault';
import { useMasters } from '@/hooks/queries';
import {
  BUSINESS_VIEW_ORDER,
  BUSINESS_VIEWS,
  currentBusinessView,
  type BusinessViewCode,
} from '@/features/clients/businessViews';

/** the view the list is in now, and each view's filter */
export function useBusinessView(table: TableController) {
  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];
  const csrLineId = sls.find(s => s.code === 'CSR')?.id;
  const buIds = Object.fromEntries(
    (['B2B', 'B2G', 'B2I'] as const).map(c => [c, bus.find(b => b.code === c)?.id])
  ) as Partial<Record<'B2B' | 'B2G' | 'B2I', string>>;
  const filtersOf = (code: BusinessViewCode): Record<string, string> | null => {
    if (code === 'ALL') return {};
    if (code === 'CSR') return csrLineId ? { serviceLineId: csrLineId } : null;
    const id = buIds[code];
    return id ? { businessUnitId: id } : null;
  };
  const code = currentBusinessView(table.state.filters as Record<string, string>, {
    csrLineId,
    buIds,
  });
  return { code, def: BUSINESS_VIEWS[code], filtersOf };
}

export function BusinessViewSelect({ table }: { table: TableController }) {
  const { code: current, filtersOf } = useBusinessView(table);
  const myDefault = useMyDefault('clients');
  const views = BUSINESS_VIEW_ORDER.map(c => ({
    ...BUSINESS_VIEWS[c],
    filters: filtersOf(c),
  })).filter(v => v.filters);

  const pick = (code: BusinessViewCode) => {
    const v = views.find(x => x.code === code);
    if (!v?.filters) return;
    const filters = { ...table.state.filters };
    delete filters.businessUnitId;
    delete filters.serviceLineId;
    table.actions.setFilters({ ...filters, ...v.filters }, table.state.filterLabels);
    // the view's columns: my own default for it, else ours
    if (!myDefault.apply(table, myDefault.configFor(code))) table.actions.resetColumns();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="group relative inline-flex items-center gap-1 px-1 pb-1 text-[15px] font-bold tracking-wide text-primary"
          title="Arrange the list for a line of business — its records and its columns"
        >
          {BUSINESS_VIEWS[current].label}
          <ChevronDown className="size-4 opacity-70 transition-transform group-data-[state=open]:rotate-180" />
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[linear-gradient(90deg,#2563eb,#38bdf8)]"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Line of business view</DropdownMenuLabel>
        {views.map(v => (
          <DropdownMenuItem
            key={v.code}
            onSelect={() => pick(v.code)}
            className="flex items-start gap-2"
          >
            <span className="mt-0.5 w-4">{v.code === current && <Check className="size-4" />}</span>
            <span className="flex-1">
              <span className="block font-semibold">{v.label}</span>
              <span className="block text-xs text-muted-foreground">{v.hint}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
