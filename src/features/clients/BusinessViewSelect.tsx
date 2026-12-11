// File: BusinessViewSelect.tsx
// Path: src/features/clients/BusinessViewSelect.tsx
//
// How the clients list is arranged, on the two axes the data actually has (10 Dec 2026):
//
//   Business unit   All business units · B2B · B2G · B2I   — what a record IS
//   Service line    All service lines · CSR · KaaS · TaaS   — what we SELL them
//
// They combine: B2I + CSR is "colleges we do CSR work with", with the CSR columns on. Service
// lines come straight from the masters, so one an admin adds tomorrow appears here on its own.
//
// Picking either sets a normal list filter (businessUnitId / serviceLineId) — it shows as a
// chip, stays in the link and saves with templates — and puts that combination's columns on:
// the user's own "My default" for it, else for its business unit, else our Standard.
// "Make this my default view" pins the combination you are in as the list you land on.
//
// The SPOC list uses the same switch with `applyColumns={false}`: a SPOC list has no per-unit
// column sets to swap, it just needs the same two filters in the same place, so the two pages
// are arranged the same way and there is one switch in the codebase rather than two.

'use client';

import { Check, ChevronDown, Star } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { TableController } from '@/components/data-table';
import { useMyDefault } from '@/components/data-table/useMyDefault';
import { useDefaultView } from '@/components/data-table/useDefaultView';
import { useMasters } from '@/hooks/queries';
import {
  BUSINESS_UNITS,
  BUSINESS_UNIT_ORDER,
  currentBusinessView,
  legacyLayoutKey,
  resolveView,
  type BusinessUnitCode,
  type BusinessViewDef,
} from '@/features/clients/businessViews';

/** the business unit + service line the list is in now, and the view that follows from it */
export function useBusinessView(table: TableController): {
  view: BusinessViewDef;
  bu: BusinessUnitCode;
  slId: string | null;
  bus: { id: string; code: string | null; name: string }[];
  sls: { id: string; code: string | null; name: string }[];
} {
  const bus = (useMasters('business-units').data ?? []).filter(b => b.isActive);
  const sls = (useMasters('service-lines').data ?? []).filter(s => s.isActive);
  const { bu, slId } = currentBusinessView(table.state.filters as Record<string, string>, {
    bus,
    sls,
  });
  const sl = slId ? (sls.find(s => s.id === slId) ?? null) : null;
  const view = resolveView(bu, sl?.code ? { code: sl.code, name: sl.name } : null);
  return { view, bu, slId, bus, sls };
}

export function BusinessViewSelect({
  table,
  /** the clients list swaps its columns per combination; other lists only filter */
  applyColumns = true,
  module = 'clients',
}: {
  table: TableController;
  applyColumns?: boolean;
  module?: string;
}) {
  const { view, bu, slId, bus, sls } = useBusinessView(table);
  const myDefault = useMyDefault(module);
  const landing = useDefaultView(module);

  /** the saved columns for a combination: its own, else its business unit's, else Standard */
  const putColumnsOn = (key: string, buCode: BusinessUnitCode) => {
    if (!applyColumns) return;
    const legacy = legacyLayoutKey(key);
    const cfg =
      myDefault.configFor(key) ??
      (legacy ? myDefault.configFor(legacy) : null) ??
      myDefault.configFor(buCode);
    if (!myDefault.apply(table, cfg)) table.actions.resetColumns();
  };

  const go = (nextBu: BusinessUnitCode, nextSlId: string | null) => {
    const filters = { ...table.state.filters };
    const labels = { ...table.state.filterLabels };
    delete filters.businessUnitId;
    delete filters.serviceLineId;
    delete labels.businessUnitId;
    delete labels.serviceLineId;
    const buRow = nextBu === 'ALL' ? null : bus.find(b => b.code === nextBu);
    const slRow = nextSlId ? sls.find(s => s.id === nextSlId) : null;
    if (buRow) {
      filters.businessUnitId = buRow.id;
      labels.businessUnitId = buRow.name;
    }
    if (slRow) {
      filters.serviceLineId = slRow.id;
      labels.serviceLineId = slRow.name;
    }
    table.actions.setFilters(filters, labels);
    putColumnsOn(slRow?.code ? `${nextBu}:${slRow.code}` : nextBu, nextBu);
  };

  // a business unit with no row in the masters cannot be filtered on — leave it out
  const units = BUSINESS_UNIT_ORDER.filter(c => c === 'ALL' || bus.some(b => b.code === c));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="group relative inline-flex items-center gap-1 px-1 pb-1 text-[15px] font-bold tracking-wide text-primary"
          title="Arrange the list — business unit (what a record is) and service line (what we sell them)"
        >
          {view.label}
          <ChevronDown className="size-4 opacity-70 transition-transform group-data-[state=open]:rotate-180" />
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[linear-gradient(90deg,#2563eb,#38bdf8)]"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Business unit</DropdownMenuLabel>
        {units.map(code => (
          <DropdownMenuItem
            key={code}
            onSelect={() => go(code, slId)}
            className="flex items-start gap-2"
          >
            <span className="mt-0.5 w-4">{code === bu && <Check className="size-4" />}</span>
            <span className="flex-1">
              <span className="block font-semibold">{BUSINESS_UNITS[code].label}</span>
              <span className="block text-xs text-muted-foreground">
                {BUSINESS_UNITS[code].hint}
              </span>
            </span>
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuLabel>Service line</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => go(bu, null)} className="flex items-start gap-2">
          <span className="mt-0.5 w-4">{!slId && <Check className="size-4" />}</span>
          <span className="flex-1">
            <span className="block font-semibold">All service lines</span>
            <span className="block text-xs text-muted-foreground">
              Everything this business unit buys
            </span>
          </span>
        </DropdownMenuItem>
        {sls.map(s => (
          <DropdownMenuItem
            key={s.id}
            onSelect={() => go(bu, s.id)}
            className="flex items-start gap-2"
          >
            <span className="mt-0.5 w-4">{s.id === slId && <Check className="size-4" />}</span>
            <span className="flex-1">
              <span className="block font-semibold">{s.name}</span>
              {s.code === 'CSR' && (
                <span className="block text-xs text-muted-foreground">
                  Adds CSR figures, programmes & reports
                </span>
              )}
            </span>
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void landing.save(table, view.label)}>
          <Star className={landing.hasMine ? 'fill-amber-400 text-amber-500' : undefined} />
          <span className="flex-1">Make this my default view</span>
        </DropdownMenuItem>
        {landing.hasMine && (
          <DropdownMenuItem onSelect={() => void landing.clear()}>
            <span className="w-4" />
            <span className="flex-1 text-muted-foreground">Clear my default view</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
