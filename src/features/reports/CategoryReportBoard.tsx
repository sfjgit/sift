// File: CategoryReportBoard.tsx
// Path: src/features/reports/CategoryReportBoard.tsx
//
// CASPA 📈 Category Report (view_spoc_csr_dashboard.php categoryReportView + catDrillOverlay): one row per client
// category, "N/A" for clients without one, an "All" row, and every number opens the records behind it.
// One component: the /category-report page and the dashboard's full-screen pop-up both render it. The address
// carries the dashboard's own filters (WS_DEFAULTS), so the report counts what the dashboard shows.
// sift's own additions: the same table by business unit, service line or state, and Mine / My team / Everyone.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { CONTROL, SegSwitch } from '@/components/caspa/kit';
import { PageTitle } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePermissions } from '@/features/auth/usePermissions';
import { ActivityCell } from '@/features/spocs/SpocActivity';
import { MailHistoryButton } from '@/features/workspace/CountCells';
import { WS_DEFAULTS, coverageParams, spocParamsFromState } from '@/features/workspace/params';
import { useMasters } from '@/hooks/queries';
import { coverageApi, spocsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { useUrlState } from '@/lib/nav/url-state';
import { cn } from '@/lib/utils';
import type { ListParams } from '@/types/api';
import type { CoverageGroupBy, CoverageReportMetric, CoverageReportRow } from '@/types/meetings';

const DEFAULTS = {
  ...WS_DEFAULTS,
  group: 'category',
  /** client name, typed here */
  cq: '',
  /** the dashboard table's own column filters, as a query string */
  hf: '',
};
/** dashboard state that filters nothing, or that has its own control on this screen */
const NOT_A_FILTER = new Set([
  'owner', 'view', 'bu', 'sl', 'cols', 'sortBy', 'sortDir', 'limit', 'page', 'sel', 'desAll', 'group', 'cq',
]); // prettier-ignore

const OWNERS: [string, string][] = [
  ['me', 'Mine'],
  ['team', 'My team'],
  ['all', 'Everyone'],
];
const GROUPS: [CoverageGroupBy, string][] = [
  ['category', 'Client Category'],
  ['businessUnit', 'Business Unit'],
  ['serviceLine', 'Service Line'],
  ['state', 'State'],
];

type NumKey = Exclude<keyof CoverageReportRow, 'key' | 'label'>;
interface Col {
  key: NumKey;
  label: string;
  metric: CoverageReportMetric;
  kind: 'clients' | 'spocs';
  /** the pop-up's second line, in CASPA's words */
  means: string;
}
const COLS: Col[] = [
  { key: 'totalClients', label: 'Total Clients', metric: 'all', kind: 'clients', means: 'All clients' },
  { key: 'clientsWithSpoc', label: 'Clients (with SPOC)', metric: 'with', kind: 'clients', means: 'Clients with a SPOC' },
  { key: 'clientsWithoutSpoc', label: 'No SPOC', metric: 'without', kind: 'clients', means: 'Clients without a SPOC' },
  { key: 'spocs', label: 'SPOCs', metric: 'spocs', kind: 'spocs', means: 'SPOCs' },
  { key: 'hasEmail', label: 'Has Email', metric: 'hasEmail', kind: 'spocs', means: 'SPOCs with email' },
  { key: 'noEmail', label: 'No Email', metric: 'noEmail', kind: 'spocs', means: 'SPOCs without email' },
  { key: 'hasMobile', label: 'Has Mobile', metric: 'hasMobile', kind: 'spocs', means: 'SPOCs with mobile' },
  { key: 'noMobile', label: 'No Mobile', metric: 'noMobile', kind: 'spocs', means: 'SPOCs without mobile' },
  { key: 'hasEmailAndMobile', label: 'Has Email & Mobile', metric: 'both', kind: 'spocs', means: 'SPOCs with email & mobile' },
  { key: 'hasLinkedin', label: 'Has LinkedIn', metric: 'hasLinkedin', kind: 'spocs', means: 'SPOCs with LinkedIn' },
  { key: 'noLinkedin', label: 'No LinkedIn', metric: 'noLinkedin', kind: 'spocs', means: 'SPOCs without LinkedIn' },
]; // prettier-ignore

const exportReport = (groupLabel: string, rows: CoverageReportRow[]) => {
  const csv = [
    [groupLabel, ...COLS.map(c => c.label)],
    ...rows.map(r => [r.label, ...COLS.map(c => r[c.key])]),
  ]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
  a.download = `category-report-${groupLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

interface Drill {
  /** undefined = the "All" row */
  groupKey?: string;
  title: string;
  col: Col;
}

export function CategoryReportBoard() {
  const { can } = usePermissions();
  const { state: u, set, href } = useUrlState(DEFAULTS);
  const owner = u.owner || 'all';
  const groupBy = (GROUPS.find(g => g[0] === u.group)?.[0] ?? 'category') as CoverageGroupBy;
  const groupLabel = GROUPS.find(g => g[0] === groupBy)![1];

  const [text, setText] = useState(u.cq);
  const [clientName] = useDebounce(text.trim(), 300);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  const params = useMemo<ListParams>(
    () => ({
      ...coverageParams(
        spocParamsFromState(u, {
          owner,
          headerFilters: Object.fromEntries(new URLSearchParams(u.hf)),
        }),
        owner
      ),
      search: clientName || undefined,
    }),
    [u, owner, clientName]
  );
  const q = useQuery({
    queryKey: ['coverage', 'report', groupBy, params],
    queryFn: () => coverageApi.report(groupBy, params),
    placeholderData: keepPreviousData,
  });

  // what the dashboard filters by, besides the controls shown here
  const fromDashboard = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).filter(
    k => !NOT_A_FILTER.has(k) && JSON.stringify(u[k]) !== JSON.stringify(DEFAULTS[k])
  );
  const clearDashboard = () =>
    set(Object.fromEntries(fromDashboard.map(k => [k, DEFAULTS[k]])) as Partial<typeof DEFAULTS>);

  const [sort, setSort] = useState<{ by: 'label' | NumKey; desc: boolean }>({
    by: 'label',
    desc: false,
  });
  const rows = useMemo(() => {
    const list = [...(q.data?.rows ?? [])];
    const { by, desc } = sort;
    list.sort((a, b) => (by === 'label' ? a.label.localeCompare(b.label) : a[by] - b[by]));
    return desc ? list.reverse() : list;
  }, [q.data, sort]);
  const onSort = (by: 'label' | NumKey) =>
    setSort(s => ({ by, desc: s.by === by ? !s.desc : by !== 'label' }));

  const [drill, setDrill] = useState<Drill | null>(null);
  const stale = q.isPlaceholderData;

  /** the dashboard's own table, narrowed to one row of this report */
  const mainTable = (key: string) => {
    const next = new URLSearchParams(href.split('?')[1] ?? '');
    for (const k of ['group', 'cq', 'hf', 'page', 'view']) next.delete(k);
    next.set('owner', owner);
    next.set(
      { category: 'clientCategoryId', businessUnit: 'bu', serviceLine: 'sl', state: 'cState' }[
        groupBy
      ],
      key
    );
    return `/dashboard?${next}`;
  };

  const head = (by: 'label' | NumKey, label: string) => (
    <th
      key={by}
      scope="col"
      aria-sort={sort.by === by ? (sort.desc ? 'descending' : 'ascending') : 'none'}
      className={cn(by === 'label' ? 'sticky left-0 z-20' : 'text-right')}
    >
      <button type="button" onClick={() => onSort(by)} className="font-inherit hover:underline">
        {label}
        {sort.by === by ? (sort.desc ? ' ▼' : ' ▲') : ''}
      </button>
    </th>
  );

  const line = (r: CoverageReportRow, all = false) => (
    <tr key={r.key} className={cn(all && 'font-bold')}>
      <td className="sticky left-0 z-10 bg-background font-medium whitespace-nowrap">
        {!all && r.spocs > 0 && can('spocs.read') ? (
          <button
            type="button"
            title="View SPOCs"
            className="text-left text-primary hover:underline"
            onClick={() => setDrill({ groupKey: r.key, title: r.label, col: COLS[3]! })}
          >
            {r.label}
          </button>
        ) : all ? (
          groupBy === 'category' ? (
            'All Categories'
          ) : (
            'All'
          )
        ) : (
          r.label
        )}
      </td>
      {COLS.map(c => {
        const v = r[c.key];
        return (
          <td key={c.key} className="text-right tabular">
            {v > 0 && (c.kind === 'clients' || can('spocs.read')) ? (
              <button
                type="button"
                title="View"
                className={cn(
                  'hover:underline',
                  c.key === 'clientsWithoutSpoc' ? 'text-destructive' : 'text-primary'
                )}
                onClick={() =>
                  setDrill({
                    groupKey: all ? undefined : r.key,
                    title: all ? 'All' : r.label,
                    col: c,
                  })
                }
              >
                {fmtNumber(v)}
              </button>
            ) : (
              fmtNumber(v)
            )}
          </td>
        );
      })}
    </tr>
  );

  return (
    <div className="space-y-3">
      <PageTitle hint="Clients and SPOCs per client category, business unit, service line or state, under the dashboard's filters.">
        Category Report
      </PageTitle>

      <div className="flex flex-wrap items-center gap-2">
        <SegSwitch
          title="Group by"
          value={groupBy}
          onChange={v => set({ group: v })}
          options={GROUPS}
        />
        <SegSwitch
          title="Whose records"
          value={owner}
          onChange={v => set({ owner: v })}
          options={OWNERS}
        />
        <select
          aria-label="Business unit"
          className={cn(CONTROL, 'w-auto')}
          value={u.bu ?? ''}
          onChange={e => set({ bu: e.target.value || null })}
        >
          <option value="">All business units</option>
          {bus
            .filter(b => b.isActive)
            .map(b => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
        </select>
        <select
          aria-label="Service line"
          className={cn(CONTROL, 'w-auto')}
          value={u.sl ?? ''}
          onChange={e => set({ sl: e.target.value || null })}
        >
          <option value="">All service lines</option>
          {sls
            .filter(s => s.isActive)
            .map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
        <input
          type="search"
          aria-label="Search clients"
          placeholder="Search client…"
          className={cn(CONTROL, 'w-52')}
          value={text}
          onChange={e => setText(e.target.value)}
          onBlur={() => set({ cq: text.trim() })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="font-semibold">Click any number to see those records</span>
        {fromDashboard.length > 0 && (
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-600/10 px-3 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
            {fromDashboard.length} dashboard filter{fromDashboard.length === 1 ? '' : 's'} on
            <button type="button" className="underline" onClick={clearDashboard}>
              Clear
            </button>
          </span>
        )}
        {(q.isFetching || stale) && <span className="text-muted-foreground">Counting…</span>}
        {can('spocs.export') && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={!q.data?.rows.length || stale}
            onClick={() => q.data && exportReport(groupLabel, [...rows, q.data.grand])}
          >
            📥 Export CSV
          </Button>
        )}
      </div>

      {q.isError ? (
        <p className="crm-box p-6 text-center text-sm text-destructive">
          Could not load the report.{' '}
          <button type="button" className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className={cn('crm-box crm-scroll', stale && 'opacity-60')}>
          <table className="crm-sheet">
            <caption className="sr-only">Category Report by {groupLabel}</caption>
            <thead>
              <tr>
                {head('label', groupLabel)}
                {COLS.map(c => head(c.key, c.label))}
              </tr>
            </thead>
            <tbody>
              {q.data && rows.length ? (
                <>
                  {rows.map(r => line(r))}
                  {line(q.data.grand, true)}
                </>
              ) : (
                <tr>
                  <td colSpan={COLS.length + 1} className="py-8 text-center text-muted-foreground">
                    {q.isLoading
                      ? 'Loading category report…'
                      : 'No categories found matching your filters'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {groupBy === 'serviceLine' && (
        <p className="text-xs text-muted-foreground">
          A client in several service lines is counted in each of them, and once in the All row.
        </p>
      )}
      {groupBy === 'state' && (
        <p className="text-xs text-muted-foreground">By the state of the client’s main office.</p>
      )}

      {drill && (
        <RecordsDialog
          key={`${drill.groupKey ?? '*'}|${drill.col.key}`}
          drill={drill}
          groupBy={groupBy}
          params={params}
          mainTable={drill.groupKey ? mainTable(drill.groupKey) : null}
          onClose={() => setDrill(null)}
        />
      )}
    </div>
  );
}

const PAGE = 100;
const DASH = <span className="text-muted-foreground">-</span>;

/** CASPA catDrillOverlay: the clients or SPOCs behind one number, 100 at a time */
function RecordsDialog({
  drill,
  groupBy,
  params,
  mainTable,
  onClose,
}: {
  drill: Drill;
  groupBy: CoverageGroupBy;
  params: ListParams;
  mainTable: string | null;
  onClose: () => void;
}) {
  const { col, groupKey, title } = drill;
  const clients = col.kind === 'clients';
  const ask = (page: number): ListParams => ({
    ...params,
    groupBy,
    key: groupKey,
    metric: col.metric,
    page,
    limit: PAGE,
  });
  const base = {
    initialPageParam: 1,
    getNextPageParam: (last: { total: number }, pages: unknown[]) =>
      pages.length * PAGE < last.total ? pages.length + 1 : undefined,
  };
  const key = ['coverage', 'report-rows', groupBy, groupKey ?? '*', col.metric, params];
  const cq = useInfiniteQuery({
    ...base,
    queryKey: [...key, 'clients'],
    queryFn: ({ pageParam }) => coverageApi.reportClients(ask(pageParam)),
    enabled: clients,
  });
  const sq = useInfiniteQuery({
    ...base,
    queryKey: [...key, 'spocs'],
    queryFn: ({ pageParam }) => coverageApi.reportSpocs(ask(pageParam)),
    enabled: !clients,
  });
  const q = clients ? cq : sq;
  const cRows = cq.data?.pages.flatMap(p => p.rows) ?? [];
  const sRows = sq.data?.pages.flatMap(p => p.rows) ?? [];
  const shown = clients ? cRows.length : sRows.length;
  const first = clients ? cq.data?.pages[0] : sq.data?.pages[0];
  const total = first?.total ?? 0;
  const counts = cq.data?.pages[0];

  // comments, tasks and mails of the rows on screen, a moment after them (as on the dashboard)
  const extras = useQueries({
    queries: (sq.data?.pages ?? []).map(p => {
      const ids = p.rows.map(r => r.id);
      return {
        queryKey: ['spocs', 'row-extras', ids],
        queryFn: () => spocsApi.rowExtras(ids),
        enabled: ids.length > 0,
        staleTime: 60_000,
      };
    }),
  });
  const extraOf = (id: string) => extras.find(e => e.data?.[id])?.data?.[id];

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="flex max-h-[92svh] flex-col sm:max-w-[min(96vw,1200px)]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{col.means}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 border-b pb-2 text-[13px] text-muted-foreground">
          <span>
            {q.isLoading || q.isError
              ? ''
              : !clients
                ? `Showing ${fmtNumber(shown)} of ${fmtNumber(total)} SPOC${total === 1 ? '' : 's'}`
                : col.metric === 'all'
                  ? `${fmtNumber(total)} clients · ${fmtNumber(counts?.withSpoc)} with SPOC · ${fmtNumber(counts?.withoutSpoc)} without`
                  : `Showing ${fmtNumber(shown)} of ${fmtNumber(total)} client${total === 1 ? '' : 's'}`}
          </span>
          {mainTable && (
            <Button asChild size="sm" variant="outline" className="ml-auto">
              <Link href={mainTable} title="Show these in the dashboard's table instead">
                Open in main table
              </Link>
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {q.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
          ) : q.isError ? (
            <p className="py-10 text-center text-sm text-destructive">
              Could not load the records.{' '}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : !shown ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {clients ? 'No clients found' : 'No SPOCs found'}
            </p>
          ) : (
            <>
              <div className="crm-box overflow-x-auto">
                {clients ? (
                  <table className="crm-sheet">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Client ID</th>
                        <th>Client Name</th>
                        <th>Industry</th>
                        <th className="text-right">SPOCs</th>
                        <th className="text-right">With Email</th>
                        <th className="text-right">With Mobile</th>
                        <th className="text-right">Email &amp; Mobile</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cRows.map((c, i) => (
                        <tr key={c.id}>
                          <td className="tabular">{i + 1}</td>
                          <td className="tabular">{c.caspaId ?? DASH}</td>
                          <td className="font-medium">
                            <Link href={`/clients/${c.id}`} className="hover:underline">
                              {c.name}
                            </Link>
                          </td>
                          <td>{c.industry ?? DASH}</td>
                          <td className="text-right tabular">{c.spocs}</td>
                          <td className="text-right tabular">{c.email}</td>
                          <td className="text-right tabular">{c.mobile}</td>
                          <td className="text-right tabular">{c.both}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="crm-sheet">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Client</th>
                        <th>Client Category</th>
                        <th>Business Unit</th>
                        <th>Service Line</th>
                        <th>Name</th>
                        <th>Designation</th>
                        <th>Email</th>
                        <th>Mobile</th>
                        <th>LinkedIn</th>
                        <th>State</th>
                        <th className="text-right">Distance (km)</th>
                        <th>Comments</th>
                        <th>Tasks</th>
                        <th>Email History</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sRows.map((s, i) => {
                        const x = extraOf(s.id);
                        return (
                          <tr key={s.id}>
                            <td className="tabular">{i + 1}</td>
                            <td className="max-w-56 truncate" title={s.client.name}>
                              <Link href={`/clients/${s.client.id}`} className="hover:underline">
                                {s.client.name}
                              </Link>
                            </td>
                            <td className="whitespace-nowrap">{s.client.category ?? DASH}</td>
                            <td>{s.bu}</td>
                            <td>{s.sl}</td>
                            <td className="font-medium whitespace-nowrap">
                              <Link href={`/spocs/${s.id}`} className="hover:underline">
                                {s.name}
                              </Link>
                            </td>
                            <td className="max-w-56 truncate" title={s.designation ?? ''}>
                              {s.designation || DASH}
                            </td>
                            <td>
                              {s.email ? (
                                <a href={`mailto:${s.email}`} className="hover:underline">
                                  {s.email}
                                </a>
                              ) : (
                                DASH
                              )}
                            </td>
                            <td className="whitespace-nowrap">{s.phone || DASH}</td>
                            <td>
                              {s.linkedin ? (
                                <a
                                  href={
                                    /^https?:/i.test(s.linkedin)
                                      ? s.linkedin
                                      : `https://${s.linkedin}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  View
                                </a>
                              ) : (
                                DASH
                              )}
                            </td>
                            <td>{s.state || DASH}</td>
                            <td className="text-right tabular">{s.distanceKm ?? DASH}</td>
                            <td>
                              {x?.comments?.count ? (
                                <ActivityCell spocId={s.id} tab="comment">
                                  <span className="text-primary">{x.comments.count} ›</span>
                                </ActivityCell>
                              ) : x ? (
                                0
                              ) : (
                                '…'
                              )}
                            </td>
                            <td>
                              {x?.openTasks ? (
                                <ActivityCell spocId={s.id} tab="task">
                                  <span className="text-primary">{x.openTasks} ›</span>
                                </ActivityCell>
                              ) : x ? (
                                0
                              ) : (
                                '…'
                              )}
                            </td>
                            <td>
                              {x?.reach?.mails ? (
                                <MailHistoryButton spocId={s.id} spocName={s.name}>
                                  {x.reach.mails} ›
                                </MailHistoryButton>
                              ) : x ? (
                                0
                              ) : (
                                '…'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
              {q.hasNextPage && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mx-auto my-3 flex"
                  disabled={q.isFetchingNextPage}
                  onClick={() => void q.fetchNextPage()}
                >
                  {q.isFetchingNextPage
                    ? 'Loading…'
                    : `Load ${fmtNumber(Math.min(PAGE, total - shown))} more`}
                </Button>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
