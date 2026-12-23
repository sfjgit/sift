// File: page.tsx
// Path: src/app/(app)/category-report/page.tsx
//
// CATEGORY REPORT — CASPA's category matrix (category_report / category_report_export), kept
// from the old SPOC Dashboard page when the workspace became the dashboard (23 Dec 2026). The
// rest of that page (headline cards, gaps, where, CSR money, worked) is on the dashboard itself.
//
// Words are CASPA's own ("Total Clients", "No SPOC", "Has Email & Mobile" …). Every number
// opens those records; the last row is CASPA's "All" grand total; the table exports as CSV.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { PageTitle } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { useMasters } from '@/hooks/queries';
import { useDebounce } from 'use-debounce';
import { coverageApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CoverageGroupBy } from '@/types/meetings';

type Owner = 'me' | 'team' | 'all';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const GROUPS: { value: CoverageGroupBy; label: string }[] = [
  { value: 'category', label: 'Client Category' },
  { value: 'businessUnit', label: 'Business Unit' },
  { value: 'serviceLine', label: 'Service Line' },
  { value: 'state', label: 'State' },
];

type ReportRow = NonNullable<Awaited<ReturnType<typeof coverageApi.report>>>[number];
type NumKey =
  | 'totalClients'
  | 'clientsWithSpoc'
  | 'clientsWithoutSpoc'
  | 'spocs'
  | 'hasEmail'
  | 'noEmail'
  | 'hasMobile'
  | 'noMobile'
  | 'hasEmailAndMobile'
  | 'hasLinkedin'
  | 'noLinkedin';
interface DrillCtx {
  owner: Owner;
  buId: string | null;
  slId: string | null;
}

/** the group a row stands for, as filters on each list */
const groupParam = (
  key: string | null,
  groupBy: CoverageGroupBy,
  list: 'clients' | 'spocs'
): string[] => {
  if (!key) return [];
  const v = encodeURIComponent(key);
  if (groupBy === 'businessUnit') return [list === 'clients' ? `businessUnitId=${v}` : `bu=${v}`];
  if (groupBy === 'serviceLine') return [list === 'clients' ? `serviceLineId=${v}` : `sl=${v}`];
  if (groupBy === 'state') return [`state=${v}`];
  return [list === 'clients' ? `categoryId=${v}` : `clientCategoryId=${v}`];
};
const clientsHref = (extra: string[]) => (key: string | null, g: CoverageGroupBy, c: DrillCtx) =>
  `/clients?${[...groupParam(key, g, 'clients'), ...(c.buId ? [`businessUnitId=${c.buId}`] : []), ...(c.slId ? [`serviceLineId=${c.slId}`] : []), ...extra].join('&')}`;
const spocsHref = (extra: string[]) => (key: string | null, g: CoverageGroupBy, c: DrillCtx) =>
  `/dashboard?${['view=spocs', `owner=${c.owner}`, ...groupParam(key, g, 'spocs'), ...(c.buId ? [`bu=${c.buId}`] : []), ...(c.slId ? [`sl=${c.slId}`] : []), ...extra].join('&')}`;

const REPORT_COLS: {
  key: NumKey;
  label: string;
  kind: 'clients' | 'spocs';
  hint?: string;
  tone?: (v: number) => string | false;
  href: (key: string | null, g: CoverageGroupBy, c: DrillCtx) => string;
}[] = [
  { key: 'totalClients', label: 'Total Clients', kind: 'clients', href: clientsHref([]) },
  {
    key: 'clientsWithSpoc',
    label: 'Clients (with SPOC)',
    kind: 'clients',
    tone: () => 'text-success',
    href: clientsHref(['hasSpocs=yes']),
  },
  {
    key: 'clientsWithoutSpoc',
    label: 'No SPOC',
    kind: 'clients',
    tone: v => v > 0 && 'font-semibold text-destructive',
    href: clientsHref(['missing=spocs']),
  },
  { key: 'spocs', label: 'SPOCs', kind: 'spocs', href: spocsHref([]) },
  { key: 'hasEmail', label: 'Has Email', kind: 'spocs', href: spocsHref(['has=email']) },
  {
    key: 'noEmail',
    label: 'No Email',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=email']),
  },
  { key: 'hasMobile', label: 'Has Mobile', kind: 'spocs', href: spocsHref(['has=phone']) },
  {
    key: 'noMobile',
    label: 'No Mobile',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=phone']),
  },
  {
    key: 'hasEmailAndMobile',
    label: 'Has Email & Mobile',
    kind: 'spocs',
    tone: () => 'font-medium',
    href: spocsHref(['has=email,phone']),
  },
  { key: 'hasLinkedin', label: 'Has LinkedIn', kind: 'spocs', href: spocsHref(['has=linkedin']) },
  {
    key: 'noLinkedin',
    label: 'No LinkedIn',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=linkedin']),
  },
];

/** CASPA's "All Categories" grand row */
const totalRow = (rows: ReportRow[]): ReportRow => {
  const t = { ...rows[0]!, key: '__all', label: 'All' } as ReportRow;
  for (const c of REPORT_COLS)
    (t as Record<NumKey, number>)[c.key] = rows.reduce((n, r) => n + (r[c.key] ?? 0), 0);
  return t;
};

/** CASPA category_report_export — the table as CSV, grand total included */
const exportReport = (groupLabel: string, rows: ReportRow[]) => {
  const all = [...rows, totalRow(rows)];
  const csv = [
    [groupLabel, ...REPORT_COLS.map(c => c.label)],
    ...all.map(r => [r.label, ...REPORT_COLS.map(c => String(r[c.key] ?? 0))]),
  ]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
  a.download = `category-report-${groupLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

function CategoryReportPage() {
  const [owner, setOwner] = useState<Owner>('all');
  const [buId, setBuId] = useState<string | null>(null);
  const [slId, setSlId] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<CoverageGroupBy>('category');
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 300);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  const params = useMemo(
    () => ({
      owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      search: search || undefined,
    }),
    [owner, buId, slId, search]
  );

  const report = useQuery({
    queryKey: ['coverage', 'report', groupBy, params],
    queryFn: () => coverageApi.report(groupBy, params),
  });

  const drillCtx: DrillCtx = { owner, buId, slId };

  return (
    <div className="space-y-4">
      <div>
        <PageTitle hint="Clients and SPOCs per category, business unit, service line or state.">
          Category Report
        </PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">Click any number to see those records.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-44"
        />
        <Combobox
          value={slId}
          onChange={setSlId}
          options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          placeholder="All service lines"
          clearable
          className="w-44"
        />
        <div className="relative min-w-44 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Search client…"
            aria-label="Search clients"
            className="h-9 pl-8"
          />
        </div>
      </div>

      {/* ── the matrix: CASPA's Category Report, groupable. Every number opens those records
           (clients → /clients, SPOCs → the workspace roster), the last row is CASPA's
           "All" grand total, and the table exports as CSV (CASPA category_report_export). ── */}
      <Panel
        title="Category Report"
        description="Click any number to see those records."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!report.data?.length}
              onClick={() =>
                exportReport(
                  GROUPS.find(g => g.value === groupBy)?.label ?? 'Group',
                  report.data ?? []
                )
              }
            >
              <Download /> Export
            </Button>
            <Combobox
              value={groupBy}
              onChange={v => v && setGroupBy(v as CoverageGroupBy)}
              options={GROUPS}
              className="w-44"
              size="sm"
            />
          </div>
        }
      >
        <div className="crm-box overflow-x-auto">
          <table className="crm-sheet">
            <caption className="sr-only">
              Category Report by {GROUPS.find(g => g.value === groupBy)?.label}
            </caption>
            <thead>
              <tr>
                <th scope="col">{GROUPS.find(g => g.value === groupBy)?.label}</th>
                {REPORT_COLS.map(c => (
                  <th key={c.key} scope="col" className="text-right" title={c.hint}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.isLoading ? (
                <tr>
                  <td
                    colSpan={REPORT_COLS.length + 1}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Counting…
                  </td>
                </tr>
              ) : !report.data?.length ? (
                <tr>
                  <td
                    colSpan={REPORT_COLS.length + 1}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nothing in this slice yet
                  </td>
                </tr>
              ) : (
                [...report.data, totalRow(report.data)].map(r => {
                  const isTotal = r.key === '__all';
                  return (
                    <tr
                      key={r.key || r.label}
                      className={cn(isTotal && 'border-t-2 bg-muted/40 font-semibold')}
                    >
                      <td className="font-medium">{r.label}</td>
                      {REPORT_COLS.map(c => {
                        const v = r[c.key];
                        const href = c.href(r.key, groupBy, drillCtx);
                        return (
                          <td key={c.key} className={cn('text-right tabular', c.tone?.(v))}>
                            {v > 0 && !isTotal ? (
                              <Link
                                href={href}
                                className="hover:underline"
                                title={`Open these ${c.kind === 'clients' ? 'clients' : 'SPOCs'}`}
                              >
                                {fmtNumber(v)}
                              </Link>
                            ) : (
                              fmtNumber(v)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {groupBy === 'serviceLine' && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            A client in several service lines is counted in each, so the All row can be more than
            the number of clients.
          </p>
        )}
        {groupBy === 'state' && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Rows are by the client’s main office; a SPOC drill opens SPOCs located in that state.
          </p>
        )}
      </Panel>
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <CategoryReportPage />
    </RequirePermission>
  );
}
