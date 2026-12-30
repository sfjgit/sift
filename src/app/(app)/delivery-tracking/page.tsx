// File: page.tsx
// Path: src/app/(app)/delivery-tracking/page.tsx
//
// Delivery / Recruitment tracking — a faithful rebuild of CASPA delivery_tracking_report.php.
// Two faces: a REPORT (filters, planned-vs-achieved stat cards with variance, a detailed records
// table, Export to Excel) and a FORM to enter/edit a person's week. A manager sees their whole
// reporting line; everyone else sees their own rows.
//
// UI rules carried across the app: the table header is sticky and the whole controls block above
// it collapses behind one button, so the table is never blocked from view.

'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  PanelTopClose,
  PanelTopOpen,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { toApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { DeliveryForm } from '@/features/delivery/DeliveryForm';
import { useAction } from '@/hooks/useResource';
import { deliveryTrackingApi, usersApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import {
  DELIVERY_STAGES,
  type DeliveryRecord,
  type DeliveryTotal,
  type StageCounts,
} from '@/types/deliveryTracking';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const thisYear = new Date().getFullYear();

/** build a CSV and hand it to the browser as a download (opens in Excel) */
function exportCsv(records: DeliveryRecord[]) {
  const head = [
    'User',
    'Week',
    'Month',
    'Year',
    ...DELIVERY_STAGES.flatMap(s => [`${s.label} Planned`, `${s.label} Achieved`]),
    'CRM Updated',
    'Remarks',
    'Updated At',
  ];
  const rows = records.map(r => [
    fullName(r.user),
    `W${r.week}`,
    MONTHS[r.month - 1] ?? r.month,
    r.year,
    ...DELIVERY_STAGES.flatMap(s => [
      r[`${s.key}Planned` as keyof StageCounts],
      r[`${s.key}Achieved` as keyof StageCounts],
    ]),
    r.crmUpdated ? 'Yes' : 'No',
    (r.remarks ?? '').replace(/\s+/g, ' '),
    fmtDateTime(r.updatedAt),
  ]);
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [head, ...rows].map(r => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `delivery-tracking-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** one planned-vs-achieved stat card (matches CASPA's layout) */
function StatCard({ total }: { total: DeliveryTotal }) {
  const label = DELIVERY_STAGES.find(s => s.key === total.stage)?.label ?? total.stage;
  const good = total.variance >= 0;
  return (
    <div className="crm-box flex flex-col items-center justify-center gap-0.5 p-3 text-center">
      <span className="text-xs font-medium text-primary">Planned: {fmtNumber(total.planned)}</span>
      <span className="text-2xl font-bold text-success tabular">{fmtNumber(total.achieved)}</span>
      <span
        className={cn('text-xs font-semibold tabular', good ? 'text-success' : 'text-destructive')}
      >
        {good ? '+' : ''}
        {fmtNumber(total.variance)}
      </span>
      <span className="mt-0.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
    </div>
  );
}

const EMPTY_FILTERS = {
  userId: null as string | null,
  year: null as number | null,
  month: null as number | null,
  week: null as number | null,
};
const LIMIT = 50;

function DeliveryTrackingPage() {
  const { can } = usePermissions();
  const canPickUser = can('clients.assign');

  const [view, setView] = useState<'report' | 'form'>('report');
  const [editRecord, setEditRecord] = useState<DeliveryRecord | null>(null);
  const [focus, setFocus] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  // the Users filter / form picker (managers only)
  const userOpts = useQuery({
    queryKey: ['users', 'options', 'delivery'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canPickUser,
  });
  const users = useMemo(() => userOpts.data ?? [], [userOpts.data]);

  const params = useMemo(
    () => ({
      userId: filters.userId ?? undefined,
      year: filters.year ?? undefined,
      month: filters.month ?? undefined,
      week: filters.week ?? undefined,
      page,
      limit: LIMIT,
    }),
    [filters, page]
  );

  const report = useQuery({
    queryKey: ['delivery-tracking', params],
    queryFn: () => deliveryTrackingApi.report(params),
    enabled: view === 'report',
  });

  const remove = useAction((id: string) => deliveryTrackingApi.remove(id), {
    success: 'Entry removed',
    onSuccess: () => void report.refetch(),
  });

  const data = report.data;
  // every matching record, not just this page (the API gives up to 500 a page)
  const [exporting, setExporting] = useState(false);
  const exportAll = async () => {
    setExporting(true);
    try {
      const all: DeliveryRecord[] = [];
      for (let p = 1; ; p++) {
        const r = await deliveryTrackingApi.report({ ...params, page: p, limit: 500 });
        all.push(...r.records);
        if (!r.records.length || all.length >= r.count) break;
      }
      exportCsv(all);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setExporting(false);
    }
  };
  const totalPages = data ? Math.max(1, Math.ceil(data.count / LIMIT)) : 1;
  const setFilter = <K extends keyof typeof EMPTY_FILTERS>(k: K, v: (typeof EMPTY_FILTERS)[K]) => {
    setFilters(f => ({ ...f, [k]: v }));
    setPage(1);
  };

  const openForm = (rec: DeliveryRecord | null) => {
    setEditRecord(rec);
    setView('form');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="Planned vs achieved across the hiring pipeline, per person per week.">
            Delivery tracking
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Recruitment pipeline: sourcing → selection → submission → NDA → reachouts → closures.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            value={view}
            onChange={v => {
              setView(v);
              if (v === 'form') setEditRecord(null);
            }}
            options={[
              { value: 'report', label: 'Report' },
              { value: 'form', label: 'Form' },
            ]}
          />
          {view === 'report' && (
            <Button size="sm" onClick={() => openForm(null)}>
              <Plus /> New<span className="max-sm:hidden"> entry</span>
            </Button>
          )}
        </div>
      </div>

      {view === 'form' ? (
        <>
          <Button size="xs" variant="outline" className="w-fit" onClick={() => setView('report')}>
            <ChevronLeft /> Back to report
          </Button>
          <DeliveryForm
            key={editRecord?.id ?? 'new'}
            record={editRecord}
            users={users}
            canPickUser={canPickUser}
            onSaved={() => {
              setView('report');
              void report.refetch();
            }}
          />
        </>
      ) : (
        <>
          {/* everything above the table collapses behind this button */}
          {!focus && (
            <>
              {/* filters */}
              <div className="flex flex-wrap items-center gap-2">
                {canPickUser && (
                  <Combobox
                    value={filters.userId}
                    onChange={v => setFilter('userId', v)}
                    options={users.map(u => ({ value: u.id, label: fullName(u) }))}
                    placeholder="All users"
                    clearable
                    className="w-48"
                  />
                )}
                <Combobox
                  value={filters.year ? String(filters.year) : null}
                  onChange={v => setFilter('year', v ? Number(v) : null)}
                  options={[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(y => ({
                    value: String(y),
                    label: String(y),
                  }))}
                  placeholder="All years"
                  clearable
                  className="w-32"
                />
                <Combobox
                  value={filters.month ? String(filters.month) : null}
                  onChange={v => setFilter('month', v ? Number(v) : null)}
                  options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
                  placeholder="All months"
                  clearable
                  className="w-32"
                />
                <Combobox
                  value={filters.week ? String(filters.week) : null}
                  onChange={v => setFilter('week', v ? Number(v) : null)}
                  options={Array.from({ length: 6 }, (_, i) => ({
                    value: String(i + 1),
                    label: `W${i + 1}`,
                  }))}
                  placeholder="All weeks"
                  clearable
                  className="w-28"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFilters(EMPTY_FILTERS);
                    setPage(1);
                  }}
                >
                  <RotateCcw /> Reset
                </Button>
              </div>

              {/* stat cards */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                {(
                  data?.totals ??
                  DELIVERY_STAGES.map(s => ({ stage: s.key, planned: 0, achieved: 0, variance: 0 }))
                ).map(t => (
                  <StatCard key={t.stage} total={t as DeliveryTotal} />
                ))}
              </div>
            </>
          )}

          {/* table toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button size="xs" variant="outline" onClick={() => setFocus(f => !f)}>
                {focus ? <PanelTopOpen /> : <PanelTopClose />}
                {focus ? 'Show controls' : 'Hide controls'}
              </Button>
              <span className="text-[13px] text-muted-foreground">
                {data ? `${fmtNumber(data.count)} record${data.count === 1 ? '' : 's'}` : '…'}
              </span>
            </div>
            <Button
              size="xs"
              variant="outline"
              disabled={!data?.records.length || exporting}
              onClick={() => void exportAll()}
            >
              {exporting ? <Loader2 className="animate-spin" /> : <Download />} Export to Excel
            </Button>
          </div>

          {/* detailed records */}
          <div className="crm-box crm-scroll">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Week</th>
                  <th scope="col">Month/Year</th>
                  {DELIVERY_STAGES.map(s => (
                    <th key={s.key} scope="col" className="text-right whitespace-nowrap">
                      {s.label}
                    </th>
                  ))}
                  <th scope="col">CRM</th>
                  <th scope="col">Remarks</th>
                  <th scope="col">Updated</th>
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.isLoading ? (
                  <tr>
                    <td colSpan={13} className="py-8 text-center text-muted-foreground">
                      Loading…
                    </td>
                  </tr>
                ) : !data?.records.length ? (
                  <tr>
                    <td colSpan={13} className="py-8 text-center text-muted-foreground">
                      No records for this filter.
                    </td>
                  </tr>
                ) : (
                  data.records.map(r => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[13px]">
                          <UserAvatar person={r.user} size="xs" /> {fullName(r.user)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">W{r.week}</td>
                      <td className="whitespace-nowrap">
                        {MONTHS[r.month - 1]} {r.year}
                      </td>
                      {DELIVERY_STAGES.map(s => {
                        const planned = Number(r[`${s.key}Planned` as keyof StageCounts] ?? 0);
                        const achieved = Number(r[`${s.key}Achieved` as keyof StageCounts] ?? 0);
                        const v = achieved - planned;
                        return (
                          <td key={s.key} className="text-right tabular whitespace-nowrap">
                            <span className="text-muted-foreground">{planned}</span>
                            <span className="mx-1">/</span>
                            <span className="font-medium">{achieved}</span>
                            {v !== 0 && (
                              <span
                                className={cn(
                                  'ml-1 text-[11px]',
                                  v > 0 ? 'text-success' : 'text-destructive'
                                )}
                              >
                                ({v > 0 ? '+' : ''}
                                {v})
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <Pill tone={r.crmUpdated ? 'success' : 'neutral'}>
                          {r.crmUpdated ? 'Yes' : 'No'}
                        </Pill>
                      </td>
                      <td
                        className="max-w-56 truncate text-[13px] text-muted-foreground"
                        title={r.remarks ?? ''}
                      >
                        {r.remarks || '—'}
                      </td>
                      <td className="whitespace-nowrap text-[12px] text-muted-foreground">
                        {fmtDateTime(r.updatedAt)}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Edit"
                          onClick={() => openForm(r)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Delete"
                          disabled={remove.isPending}
                          onClick={() => {
                            if (confirm(`Remove ${fullName(r.user)}'s W${r.week} entry?`))
                              remove.mutate(r.id);
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* pagination */}
          {data && data.count > LIMIT && (
            <div className="flex items-center justify-end gap-2 text-[13px]">
              <span className="text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                size="icon-sm"
                variant="outline"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="icon-sm"
                variant="outline"
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <DeliveryTrackingPage />
    </RequirePermission>
  );
}
