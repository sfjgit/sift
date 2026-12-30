// File: AssignedReport.tsx
// Path: src/features/reports/AssignedReport.tsx
//
// CASPA 🧭 Assigned Report (view_spoc_csr_dashboard.php assigned_report / assigned_report_spocs):
// Sales Person × Client Category × Developer → Clients, SPOCs, With Email, With Mobile, With
// Email & Mobile. Three multi-selects (all by default), sortable headers, 25/50/100/All paging,
// a Total row that counts each client once, 📥 Export CSV. Every number opens the clients or
// SPOCs behind it (clients → a client's SPOCs, with ← Back). Same workspace filters as the roster.
// Grouped, totalled and paged by the server: the book is past 60,000 clients.
// One component: the /assigned-report page and the dashboard's full-screen pop-up both render it.

'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from 'use-debounce';
import { PageTitle } from '@/components/common/PageHeader';
import { MultiCombobox } from '@/components/pickers/MultiCombobox';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SliceChip, useDashboardSlice } from '@/features/workspace/dashboardSlice';
import { coverageParams } from '@/features/workspace/params';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ListParams } from '@/types/api';
import type {
  AssignedClient,
  AssignedFigures,
  AssignedGroup,
  AssignedKind,
  AssignedPick,
  AssignedSpoc,
} from '@/types/assignedReport';

const NO_SALES = '(No Sales Person)';
const NO_DEV = '(No Developer)';
const PAGE = 100;

type Num = keyof AssignedFigures;
type SortKey = 'sales' | 'cat' | 'dev' | Num;
interface Row extends AssignedGroup {
  sales: string;
  dev: string;
}
interface Drill {
  type: 'clients' | 'spocs';
  label: string;
  pick: AssignedPick;
  kind: AssignedKind;
  back?: Drill;
}

const TEXT_COLS: [SortKey, string, string?][] = [
  ['sales', 'Sales Person', "The client's Assigned Sales"],
  ['cat', 'Client Category'],
  ['dev', 'Developer', 'Who finds the SPOCs (CASPA assign_to)'],
];
const NUM_COLS: [Num, string, string][] = [
  ['clients', 'Clients', 'clients'],
  ['spocs', 'SPOCs', 'SPOCs'],
  ['email', 'With Email', 'SPOCs with an email'],
  ['mobile', 'With Mobile', 'SPOCs with a mobile'],
  ['both', 'With Email & Mobile', 'SPOCs with email and mobile'],
];
const KIND_LABEL: Record<AssignedKind, string> = {
  all: 'All SPOCs',
  email: 'SPOCs with email',
  mobile: 'SPOCs with mobile',
  both: 'SPOCs with email & mobile',
};
const kindOf = (k: Exclude<Num, 'clients'>): AssignedKind => (k === 'spocs' ? 'all' : k);
const isText = (k: SortKey) => k === 'sales' || k === 'cat' || k === 'dev';

const csvDownload = (name: string, rows: (string | number | null)[][]) => {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([`\ufeff${rows.map(r => r.map(q).join(',')).join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
  );
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

/** a count that opens what it counts */
function NumLink({ n, title, onClick }: { n: number; title: string; onClick: () => void }) {
  if (!n) return <span className="text-muted-foreground">0</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${title} - click to view`}
      className="font-medium text-primary tabular-nums hover:underline"
    >
      {fmtNumber(n)}
    </button>
  );
}

export function AssignedReportBoard() {
  const { spocParams, owner, filters, clearFilters, dashboardHref } = useDashboardSlice();
  const params = useMemo<ListParams>(() => coverageParams(spocParams, owner), [spocParams, owner]);
  const q = useQuery({
    queryKey: ['assigned-report', params],
    queryFn: () => spocsApi.assignedReport(params),
    placeholderData: keepPreviousData,
  });
  const d = q.data;

  const [sel, setSel] = useState<{ sid: string[]; cat: string[]; did: string[] }>({
    sid: [],
    cat: [],
    did: [],
  });
  const [sort, setSort] = useState<{ k: SortKey; desc: boolean }>({ k: 'clients', desc: true });
  const [size, setSize] = useState(25);
  const [page, setPage] = useState(1);
  const [drill, setDrill] = useState<Drill | null>(null);

  const groups = useMemo<Row[]>(() => {
    const name = (id: string, none: string) => (id === '0' ? none : (d?.names[id] ?? `#${id}`));
    return (d?.groups ?? []).map(g => ({
      ...g,
      sales: name(g.sid, NO_SALES),
      dev: name(g.did, NO_DEV),
    }));
  }, [d]);

  const opts = useMemo(() => {
    const list = (k: 'sid' | 'cat' | 'did', label: (g: Row) => string) =>
      [...new Map(groups.map(g => [g[k], label(g)]))]
        .map(([value, l]) => ({ value, label: l }))
        .sort((a, b) => a.label.localeCompare(b.label));
    return {
      sid: list('sid', g => g.sales),
      cat: list('cat', g => g.cat),
      did: list('did', g => g.dev),
    };
  }, [groups]);

  const rows = useMemo(() => {
    const has = (k: 'sid' | 'cat' | 'did', v: string) => !sel[k].length || sel[k].includes(v);
    const list = groups
      .filter(g => has('sid', g.sid) && has('cat', g.cat) && has('did', g.did))
      .sort((a, b) => {
        const [x, y] = [a[sort.k], b[sort.k]];
        return typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y));
      });
    return sort.desc ? list.reverse() : list;
  }, [groups, sel, sort]);

  // Total: each client / SPOC once, so under ticked filters the server has to count it
  const filtered = sel.sid.length + sel.cat.length + sel.did.length > 0;
  const ticked = useMemo<AssignedPick>(
    () => ({
      sid: sel.sid.length ? sel.sid : undefined,
      cat: sel.cat.length ? sel.cat : undefined,
      did: sel.did.length ? sel.did : undefined,
    }),
    [sel]
  );
  const tq = useQuery({
    queryKey: ['assigned-report-total', params, ticked],
    queryFn: () => spocsApi.assignedReportTotal(params, ticked),
    enabled: filtered,
  });
  const total = filtered ? tq.data : d?.total;
  const totalLabel = `Total${filtered ? ' (filtered)' : ''}`;

  const pages = size ? Math.max(1, Math.ceil(rows.length / size)) : 1;
  const cur = Math.min(page, pages);
  const shown = size ? rows.slice((cur - 1) * size, cur * size) : rows;

  const open = (k: Num, label: string, pick: AssignedPick) =>
    setDrill(
      k === 'clients'
        ? { type: 'clients', label, pick, kind: 'all' }
        : { type: 'spocs', label, pick, kind: kindOf(k) }
    );
  const th = (k: SortKey, label: string, title?: string) => (
    <th
      key={k}
      className={cn(!isText(k) && 'text-right')}
      title={title}
      aria-sort={sort.k === k ? (sort.desc ? 'descending' : 'ascending') : undefined}
    >
      <button
        type="button"
        className="hover:text-foreground"
        onClick={() => {
          setSort(p => ({ k, desc: p.k === k ? !p.desc : !isText(k) }));
          setPage(1);
        }}
      >
        {label}{' '}
        <span className="text-[10px] text-muted-foreground">
          {sort.k === k ? (sort.desc ? '▼' : '▲') : '⇅'}
        </span>
      </button>
    </th>
  );

  const exportCsv = () =>
    total &&
    csvDownload('assigned_report.csv', [
      ['Sales Person', 'Client Category', 'Developer', ...NUM_COLS.map(c => c[1])],
      ...rows.map(r => [r.sales, r.cat, r.dev, ...NUM_COLS.map(c => r[c[0]])]),
      ['Total (each client once)', '', '', ...NUM_COLS.map(c => total[c[0]])],
    ]);

  return (
    <div className="space-y-3">
      <PageTitle hint="Sales Person × Client Category × Developer, under the dashboard's filters and search.">
        Assigned Report
      </PageTitle>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px]">
          {d ? fmtNumber(rows.length) : '…'} row{rows.length === 1 ? '' : 's'} ·{' '}
          <b>{total ? fmtNumber(total.clients) : '…'}</b> clients ·{' '}
          <b>{total ? fmtNumber(total.spocs) : '…'}</b> SPOCs (based on current filters/search)
          {d?.devOnlyMe && ' · showing only your assigned clients'}
        </span>
        <SliceChip n={filters} onClear={clearFilters} />
        {q.isFetching && d && <span className="text-xs text-muted-foreground">Counting…</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(['sid', 'cat', 'did'] as const).map((k, i) => (
          <label key={k} className="flex items-center gap-1 text-xs text-muted-foreground">
            {TEXT_COLS[i]![1]}
            <MultiCombobox
              value={sel[k]}
              onChange={v => {
                setSel(s => ({ ...s, [k]: v }));
                setPage(1);
              }}
              options={opts[k]}
              placeholder="All"
              className="w-56"
              maxChips={1}
            />
          </label>
        ))}
        <Button
          size="sm"
          variant="ghost"
          disabled={!filtered}
          onClick={() => {
            setSel({ sid: [], cat: [], did: [] });
            setPage(1);
          }}
        >
          Clear
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          disabled={!rows.length || !total}
          onClick={exportCsv}
        >
          📥 Export CSV
        </Button>
      </div>

      <div className={cn('crm-box crm-scroll', q.isPlaceholderData && 'opacity-60')}>
        <table className="crm-sheet">
          <thead>
            <tr>
              {TEXT_COLS.map(c => th(...c))}
              {NUM_COLS.map(([k, label]) => th(k, label))}
            </tr>
          </thead>
          <tbody>
            {!shown.length && (
              <ListState
                q={q}
                cols={8}
                loading="Loading assigned report…"
                failed="Could not load the assigned report."
                empty="No clients found matching your filters"
              />
            )}
            {shown.map(r => (
              <tr key={`${r.sid}|${r.cat}|${r.did}`}>
                <td className={cn(r.sid === '0' && 'text-muted-foreground')}>{r.sales}</td>
                <td>{r.cat}</td>
                <td className={cn(r.did === '0' && 'text-muted-foreground')}>{r.dev}</td>
                {NUM_COLS.map(([k, , what]) => (
                  <td key={k} className="text-right">
                    <NumLink
                      n={r[k]}
                      title={`${fmtNumber(r[k])} ${what}`}
                      onClick={() =>
                        open(k, `${r.sales} · ${r.cat} · ${r.dev}`, {
                          sid: [r.sid],
                          cat: [r.cat],
                          did: [r.did],
                        })
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={3}>
                  Total{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    (each client / SPOC counted once)
                  </span>
                </td>
                {NUM_COLS.map(([k, , what]) => (
                  <td key={k} className="text-right">
                    {total ? (
                      <NumLink
                        n={total[k]}
                        title={`${fmtNumber(total[k])} ${what}`}
                        onClick={() => open(k, totalLabel, ticked)}
                      />
                    ) : (
                      '…'
                    )}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        A client with more than one sales person or developer is listed under each of them, so the
        rows can add up to more than the Total.
      </p>

      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <span>
          Showing {rows.length ? (size ? (cur - 1) * size + 1 : 1) : 0} to{' '}
          {fmtNumber(size ? Math.min(cur * size, rows.length) : rows.length)} of{' '}
          {fmtNumber(rows.length)} rows
        </span>
        <label className="flex items-center gap-1">
          Rows
          <select
            value={size}
            onChange={e => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border bg-background px-1 py-0.5"
          >
            {[25, 50, 100, 0].map(n => (
              <option key={n} value={n}>
                {n || 'All'}
              </option>
            ))}
          </select>
        </label>
        <Button
          size="xs"
          variant="outline"
          className="ml-auto"
          disabled={cur <= 1}
          onClick={() => setPage(cur - 1)}
        >
          ← Previous
        </Button>
        <span>
          Page {cur} of {pages}
        </span>
        <Button
          size="xs"
          variant="outline"
          disabled={cur >= pages}
          onClick={() => setPage(cur + 1)}
        >
          Next →
        </Button>
      </div>

      {drill?.type === 'clients' && (
        <ClientsDrill
          params={params}
          drill={drill}
          summaryHref={c => dashboardHref({ view: 'clients', q: c.name })}
          onSpocs={(c, kind) =>
            setDrill({ type: 'spocs', label: c.name, pick: { clientId: c.id }, kind, back: drill })
          }
          onClose={() => setDrill(null)}
        />
      )}
      {drill?.type === 'spocs' && (
        <SpocsDrill
          params={params}
          drill={drill}
          onBack={drill.back && (() => setDrill(drill.back!))}
          onClose={() => setDrill(null)}
        />
      )}
    </div>
  );
}

/** the one row a table shows while loading, after an error, or when nothing matches */
function ListState({
  q,
  cols,
  loading = 'Loading…',
  failed,
  empty,
}: {
  q: { isLoading: boolean; isError: boolean; refetch: () => unknown };
  cols: number;
  loading?: string;
  failed: string;
  empty: string;
}) {
  return (
    <tr>
      <td colSpan={cols} className="py-8 text-center text-muted-foreground">
        {q.isError ? (
          <span className="text-destructive">
            {failed}{' '}
            <button type="button" className="underline" onClick={() => void q.refetch()}>
              Try again
            </button>
          </span>
        ) : q.isLoading ? (
          loading
        ) : (
          empty
        )}
      </td>
    </tr>
  );
}

interface ListPage<T> {
  total: number;
  rows: T[];
}

/** a paged list from the server: 100 at a time, searched there, and every page for the CSV */
function usePaged<T>(
  key: unknown[],
  ask: (p: { search?: string; page: number; limit: number }) => Promise<ListPage<T>>
) {
  const [text, setText] = useState('');
  const [typed] = useDebounce(text.trim(), 300);
  const search = typed || undefined;
  const q = useInfiniteQuery({
    queryKey: [...key, search],
    queryFn: ({ pageParam }) => ask({ search, page: pageParam, limit: PAGE }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.length * PAGE < last.total ? pages.length + 1 : undefined,
    placeholderData: keepPreviousData,
  });
  const all = async () => {
    const out: T[] = [];
    for (let page = 1; ; page++) {
      const r = await ask({ search, page, limit: 10_000 });
      out.push(...r.rows);
      if (!r.rows.length || out.length >= r.total) return out;
    }
  };
  return {
    q,
    text,
    setText,
    all,
    rows: q.data?.pages.flatMap(p => p.rows) ?? [],
    total: q.data?.pages[0]?.total ?? 0,
  };
}

/** the frame both pop-ups share: title, search, "Showing x of y", export, table, Load more */
function ListDialog<T>({
  title,
  label,
  noun,
  list,
  onBack,
  onClose,
  onExport,
  children,
}: {
  title: string;
  label: string;
  noun: string;
  list: {
    q: UseInfiniteQueryResult<InfiniteData<ListPage<T>>>;
    text: string;
    setText: (v: string) => void;
    rows: T[];
    total: number;
  };
  onBack?: () => void;
  onClose: () => void;
  onExport: () => Promise<void>;
  children: ReactNode;
}) {
  const { q, rows, total } = list;
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onExport();
    } catch {
      toast.error('Could not export this list. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-[min(96vw,1200px)]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{label}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          {onBack && (
            <Button size="sm" variant="ghost" onClick={onBack}>
              <ArrowLeft /> Back
            </Button>
          )}
          <Input
            value={list.text}
            onChange={e => list.setText(e.target.value)}
            placeholder="Search in this list…"
            aria-label="Search in this list"
            className="w-64"
          />
          <span className="text-[13px] text-muted-foreground">
            {q.isLoading
              ? 'Loading…'
              : `Showing ${fmtNumber(rows.length)} of ${fmtNumber(total)} ${noun}${total === 1 ? '' : 's'}`}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={!rows.length || busy}
            onClick={() => void run()}
          >
            <Download /> {busy ? 'Exporting…' : 'Export CSV'}
          </Button>
        </div>
        <div className={cn('crm-box crm-scroll max-h-[65vh]', q.isPlaceholderData && 'opacity-60')}>
          {children}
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
                : `Load ${fmtNumber(Math.min(PAGE, total - rows.length))} more`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ClientsDrill({
  params,
  drill,
  summaryHref,
  onSpocs,
  onClose,
}: {
  params: ListParams;
  drill: Drill;
  /** this client in the dashboard's Client Summary */
  summaryHref: (c: AssignedClient) => string;
  onSpocs: (c: AssignedClient, kind: AssignedKind) => void;
  onClose: () => void;
}) {
  const list = usePaged<AssignedClient>(['assigned-report-clients', params, drill.pick], p =>
    spocsApi.assignedReportClients(params, { ...drill.pick, ...p })
  );
  const people = (names: string[], none: string) => (names.length ? names.join(', ') : none);
  const nums = NUM_COLS.slice(1) as [Exclude<Num, 'clients'>, string, string][];
  return (
    <ListDialog
      title="Clients"
      label={drill.label}
      noun="client"
      list={list}
      onClose={onClose}
      onExport={async () =>
        csvDownload('assigned_report_clients.csv', [
          [
            'Client ID',
            'Client Name',
            'Client Category',
            'Sales Person',
            'Developer',
            ...nums.map(c => c[1]),
          ],
          ...(await list.all()).map(c => [
            c.caspaId,
            c.name,
            c.cat,
            people(c.sales, NO_SALES),
            people(c.devs, NO_DEV),
            ...nums.map(([k]) => c[k]),
          ]),
        ])
      }
    >
      <table className="crm-sheet">
        <thead>
          <tr>
            <th>Client ID</th>
            <th>Client Name</th>
            <th>Client Summary</th>
            <th>Client Category</th>
            <th>Sales Person</th>
            <th>Developer</th>
            {nums.map(([k, label]) => (
              <th key={k} className="text-right">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!list.rows.length && (
            <ListState
              q={list.q}
              cols={10}
              failed="Could not load these clients."
              empty="No clients found"
            />
          )}
          {list.rows.map(c => (
            <tr key={c.id}>
              <td className="tabular-nums">{c.caspaId ?? '—'}</td>
              <td className="max-w-72 truncate" title={c.name}>
                <Link href={`/clients/${c.id}`} className="font-medium hover:underline">
                  {c.name}
                </Link>
              </td>
              <td className="whitespace-nowrap">
                <Link
                  href={summaryHref(c)}
                  title="Open this client in Client Summary"
                  className="text-primary hover:underline"
                >
                  📊 Open
                </Link>
              </td>
              <td>{c.cat}</td>
              <td className="max-w-56 truncate" title={c.sales.join(', ')}>
                {people(c.sales, NO_SALES)}
              </td>
              <td className="max-w-56 truncate" title={c.devs.join(', ')}>
                {people(c.devs, NO_DEV)}
              </td>
              {nums.map(([k, , what]) => (
                <td key={k} className="text-right">
                  <NumLink
                    n={c[k]}
                    title={`${fmtNumber(c[k])} ${what}`}
                    onClick={() => onSpocs(c, kindOf(k))}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ListDialog>
  );
}

function SpocsDrill({
  params,
  drill,
  onBack,
  onClose,
}: {
  params: ListParams;
  drill: Drill;
  onBack?: () => void;
  onClose: () => void;
}) {
  const list = usePaged<AssignedSpoc>(
    ['assigned-report-spocs', params, drill.pick, drill.kind],
    p => spocsApi.assignedReportSpocs(params, { ...drill.pick, kind: drill.kind, ...p })
  );
  return (
    <ListDialog
      title={KIND_LABEL[drill.kind]}
      label={drill.label}
      noun="SPOC"
      list={list}
      {...(onBack && { onBack })}
      onClose={onClose}
      onExport={async () =>
        csvDownload('assigned_report_spocs.csv', [
          [
            'SPOC ID',
            'Name',
            'Designation',
            'Email',
            'Mobile',
            'State',
            'Distance (km)',
            'Client ID',
            'Client',
            'Client Category',
          ],
          ...(await list.all()).map(r => [
            r.caspaId,
            r.name,
            r.designation,
            r.email,
            r.phone,
            r.state,
            r.distanceKm,
            r.client.caspaId,
            r.client.name,
            r.client.cat,
          ]),
        ])
      }
    >
      <table className="crm-sheet">
        <thead>
          <tr>
            <th>SPOC ID</th>
            <th>Name</th>
            <th>Designation</th>
            <th>Email</th>
            <th>Mobile</th>
            <th>State</th>
            <th className="text-right">Distance (km)</th>
            <th>Client</th>
            <th>Category</th>
          </tr>
        </thead>
        <tbody>
          {!list.rows.length && (
            <ListState
              q={list.q}
              cols={9}
              failed="Could not load these SPOCs."
              empty="No SPOCs found"
            />
          )}
          {list.rows.map(r => (
            <tr key={r.id}>
              <td className="tabular-nums">{r.caspaId ?? '—'}</td>
              <td className="whitespace-nowrap">
                <Link href={`/spocs/${r.id}`} className="font-medium hover:underline">
                  {r.name}
                </Link>
              </td>
              <td className="max-w-56 truncate" title={r.designation ?? ''}>
                {r.designation ?? '—'}
              </td>
              <td>{r.email ?? '—'}</td>
              <td className="whitespace-nowrap">{r.phone ?? '—'}</td>
              <td>{r.state ?? '—'}</td>
              <td className="text-right tabular-nums">{r.distanceKm ?? '—'}</td>
              <td className="max-w-56 truncate" title={r.client.name}>
                <Link href={`/clients/${r.client.id}`} className="hover:underline">
                  {r.client.name}
                </Link>
              </td>
              <td>{r.client.cat ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ListDialog>
  );
}
