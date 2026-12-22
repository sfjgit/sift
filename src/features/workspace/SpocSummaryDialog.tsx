'use client';

// SL1 — CASPA's 🎯 SPOC Summary (b2i_spoc_dashboard.php, b2ispoc_handleSpocSummary).
// One row per designation or per role, over exactly the slice the one-view is showing:
// SPOCs, distinct clients, and how many have / lack an email, a mobile, a LinkedIn.
// Every number opens those SPOCs; the whole table downloads as CSV.

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { coverageApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import type { ListParams } from '@/types/api';
import type { SpocSummaryGroup, SpocSummaryStats } from '@/types/meetings';

type GroupBy = 'designation' | 'role';
type Gap = 'email' | 'phone' | 'linkedin';

const COLS: { key: keyof SpocSummaryStats; label: string; gap?: Gap; has?: boolean }[] = [
  { key: 'total', label: 'Total' },
  { key: 'clients', label: 'Clients' },
  { key: 'hasEmail', label: 'Has email', gap: 'email', has: true },
  { key: 'noEmail', label: 'No email', gap: 'email', has: false },
  { key: 'hasMobile', label: 'Has mobile', gap: 'phone', has: true },
  { key: 'noMobile', label: 'No mobile', gap: 'phone', has: false },
  { key: 'hasLinkedin', label: 'Has LinkedIn', gap: 'linkedin', has: true },
  { key: 'noLinkedin', label: 'No LinkedIn', gap: 'linkedin', has: false },
];

export function SpocSummaryDialog({
  open,
  onOpenChange,
  params,
  hrefWith,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  params: ListParams;
  hrefWith: (patch: Record<string, unknown>) => string;
}) {
  const [groupBy, setGroupBy] = useState<GroupBy>('designation');
  const q = useQuery({
    queryKey: ['coverage', 'spoc-summary', groupBy, params],
    queryFn: () => coverageApi.spocSummary(groupBy, params),
    enabled: open,
    staleTime: 60_000,
  });
  const d = q.data;

  // a cell opens the SPOC list narrowed to that group (and that gap)
  const drill = (g: SpocSummaryGroup | null, c: (typeof COLS)[number]) => {
    const patch: Record<string, unknown> = {
      view: c.key === 'clients' ? 'clients' : 'spocs',
      page: 1,
    };
    if (g)
      Object.assign(
        patch,
        groupBy === 'role'
          ? { roleCategoryId: g.value ? [g.value] : [] }
          : { designation: g.value, desig: [], desAll: '1' }
      );
    if (c.gap) patch[c.has ? 'has' : 'missing'] = [c.gap];
    return hrefWith(patch);
  };

  const exportCsv = () => {
    if (!d) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = [groupBy === 'role' ? 'Role' : 'Designation', ...COLS.map(c => c.label)];
    const lines = [
      head.map(esc).join(','),
      ...d.groups.map(g => [g.label, ...COLS.map(c => g[c.key])].map(esc).join(',')),
      ['Total', ...COLS.map(c => d.totals[c.key])].map(esc).join(','),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    );
    a.download = `spoc-summary-by-${groupBy}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cell = (g: SpocSummaryGroup | null, stats: SpocSummaryStats, c: (typeof COLS)[number]) => (
    <td key={c.key} className="text-right tabular">
      {stats[c.key] ? (
        <Link href={drill(g, c)} className="hover:underline" onClick={() => onOpenChange(false)}>
          {fmtNumber(stats[c.key])}
        </Link>
      ) : (
        <span className="text-muted-foreground">0</span>
      )}
    </td>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-hidden sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>🎯 SPOC Summary</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Group by</span>
          <Segmented
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: 'designation', label: 'Designation' },
              { value: 'role', label: 'Role' },
            ]}
          />
          <span className="ml-auto text-muted-foreground">
            {d
              ? `${fmtNumber(d.groupCount)} ${groupBy === 'role' ? 'roles' : 'designations'} · ${fmtNumber(d.totals.total)} SPOCs · ${fmtNumber(d.totals.clients)} clients${d.truncated ? ` · top ${fmtNumber(d.groups.length)} shown` : ''}`
              : ''}
          </span>
          <Button size="xs" variant="outline" onClick={exportCsv} disabled={!d}>
            📥 Export CSV
          </Button>
        </div>
        <div className="max-h-[70vh] overflow-auto rounded border">
          {q.isLoading ? (
            <Skeleton className="m-3 h-40" />
          ) : q.isError ? (
            <p className="p-4 text-sm text-destructive">Could not load the summary.</p>
          ) : (
            <table className="w-full text-xs [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_th]:py-1.5">
              <thead className="sticky top-0 z-10 bg-muted">
                <tr>
                  <th className="text-left">{groupBy === 'role' ? 'Role' : 'Designation'}</th>
                  {COLS.map(c => (
                    <th key={c.key} className="text-right whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d?.groups.map(g => (
                  <tr key={g.value || '—'} className="border-t hover:bg-muted/40">
                    <td className="max-w-[260px] truncate" title={g.label}>
                      {g.label}
                    </td>
                    {COLS.map(c => cell(g, g, c))}
                  </tr>
                ))}
              </tbody>
              {d && (
                <tfoot className="sticky bottom-0 bg-muted font-semibold">
                  <tr className="border-t">
                    <td>Total</td>
                    {COLS.map(c => cell(null, d.totals, c))}
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
