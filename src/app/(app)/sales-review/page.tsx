// File: page.tsx
// Path: src/app/(app)/sales-review/page.tsx
//
// 📈 SPOC Sales Review — CASPA csr_sales_report_taas.php (the usertype-8 "Sales Report" pop-up).
//   • sales person × SPOC sales status, with the meetings and proposals each person created after "In Discussion"
//   • TaaS cards: clients, TaaS SPOCs, updated / un-updated in the period
//   • filters: employee status, period (all / date / month / duration) on when the SPOC was last worked,
//     manager, sales person, service line, sales status, BU with its own client category / accreditation /
//     department category
//   • the table: Show 10 / 25 / 50 / All, search, sort by heading; for those who see everyone also Copy, Excel
//     and Columns
//   • every number opens the list behind it (CASPA's spoc_details_taas / spoc_meeting_details_taas pages)
// A SPOC counts for each sales person assigned to its client (else for whoever added it), as in CASPA.

'use client';

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Filter, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CONTROL, Field } from '@/components/caspa/kit';
import { PageTitle } from '@/components/common/PageHeader';
import { downloadRecords } from '@/components/data-table/exporter';
import { ColumnChart } from '@/components/charts/Charts';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { SalesReviewDrill, type Drill } from '@/features/spocs/SalesReviewDrill';
import { salesReviewApi } from '@/lib/api/endpoints';
import { useUrlState } from '@/lib/nav/url-state';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MeetKey, SalesReviewRow } from '@/types/salesReview';

const DEFAULTS = {
  emp: 'active',
  period: 'all',
  day: '',
  month: '',
  year: '',
  from: '',
  to: '',
  sales: [] as string[],
  manager: [] as string[],
  bu: [] as string[],
  st: [] as string[],
  type: '',
  ccat: [] as string[],
  acred: [] as string[],
  dep: [] as string[],
};
type F = typeof DEFAULTS;

const MEET: { key: MeetKey; label: string; fg: string }[] = [
  { key: 'planned', label: 'Meeting Planned', fg: '#0d6efd' },
  { key: 'planned_mql', label: 'Meeting Planned MQL', fg: '#0a4fa6' },
  { key: 'completed', label: 'Meeting Completed', fg: '#1a6b3c' },
  { key: 'completed_mql', label: 'Meeting Completed MQL', fg: '#145c30' },
  { key: 'proposal_discussion', label: 'Proposal in Discussion', fg: '#d97706' },
  { key: 'proposal_submitted', label: 'Proposal Submitted', fg: '#6f42c1' },
];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
function MultiPick({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string[];
  options: { id: string; label: string }[];
  onChange: (v: string[]) => void;
}) {
  const [find, setFind] = useState('');
  const shown = options.filter(o => o.label.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <Field label={label} group>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" aria-label={label} className={cn(CONTROL, 'truncate text-left')}>
            {!value.length
              ? 'Nothing selected'
              : value.length === 1
                ? (options.find(o => o.id === value[0])?.label ?? '1 selected')
                : `${value.length} selected`}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-2 text-xs">
          {options.length > 8 && (
            <Input
              value={find}
              onChange={e => setFind(e.target.value)}
              placeholder="Search"
              className="mb-1 h-7 text-xs"
            />
          )}
          <div className="mb-1 flex justify-around">
            <button
              type="button"
              className="hover:underline"
              onClick={() => onChange(shown.map(o => o.id))}
            >
              Select All
            </button>
            <button type="button" className="hover:underline" onClick={() => onChange([])}>
              Deselect All
            </button>
          </div>
          <div className="max-h-72 overflow-auto">
            {shown.map(o => (
              <label key={o.id} className="flex items-center gap-2 px-1 py-1 hover:bg-muted">
                <input
                  type="checkbox"
                  checked={value.includes(o.id)}
                  onChange={e =>
                    onChange(e.target.checked ? [...value, o.id] : value.filter(v => v !== o.id))
                  }
                />
                {o.label}
              </label>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </Field>
  );
}

type Col = {
  key: string;
  label: string;
  /** the number, for sorting and the exports */
  n: (r: SalesReviewRow) => number;
  cell: (r: SalesReviewRow) => ReactNode;
  grand: ReactNode;
  head?: CSSProperties;
  tint?: string;
};

/** CASPA's DataTable: Show n entries, Copy / Excel / Columns, search, sort by heading, the Grand Total at the foot */
function ReviewTable({
  rows,
  cols,
  grandOf,
  exports,
}: {
  rows: SalesReviewRow[];
  cols: Col[];
  grandOf: (c: Col) => number;
  exports: boolean;
}) {
  const [size, setSize] = useState(25);
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [sort, setSort] = useState<{ key: string; desc: boolean }>({ key: '', desc: false });
  const [off, setOff] = useState<string[]>([]);
  const term = text.trim().toLowerCase();
  const by = cols.find(c => c.key === sort.key);
  const all = rows
    .filter(r => !term || `${r.name} ${r.manager}`.toLowerCase().includes(term))
    .sort((a, b) => (by ? by.n(a) - by.n(b) : a.name.localeCompare(b.name)) * (sort.desc ? -1 : 1));
  const pages = size ? Math.max(1, Math.ceil(all.length / size)) : 1;
  const at = Math.min(page, pages);
  const shown = size ? all.slice((at - 1) * size, at * size) : all;
  const vis = cols.filter(c => !off.includes(c.key));

  const sheet = () => [
    ...all.map(r => ({
      'Sales Person': r.name,
      ...Object.fromEntries(vis.map(c => [c.label, c.n(r)])),
    })),
    { 'Sales Person': 'Grand Total', ...Object.fromEntries(vis.map(c => [c.label, grandOf(c)])) },
  ];
  const copy = async () => {
    const data = sheet() as Record<string, string | number>[];
    const text = [Object.keys(data[0]!), ...data.map(d => Object.values(d))]
      .map(line => line.join('\t'))
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${fmtNumber(all.length)} rows`);
    } catch {
      toast.error('Could not copy: the browser blocked it');
    }
  };
  const heading = (key: string, label: string) => (
    <button
      type="button"
      className="text-left"
      onClick={() => setSort(s => ({ key, desc: s.key === key && !s.desc }))}
    >
      {label}{' '}
      <span aria-hidden className={cn(sort.key !== key && 'opacity-40')}>
        {sort.key !== key ? '↕' : sort.desc ? '↓' : '↑'}
      </span>
    </button>
  );
  const aria = (key: string) =>
    sort.key !== key ? undefined : sort.desc ? ('descending' as const) : ('ascending' as const);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <label className="flex items-center gap-1.5">
          Show
          <select
            className={cn(CONTROL, 'h-8 w-auto')}
            value={size}
            onChange={e => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 25, 50].map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={0}>All</option>
          </select>
          entries
        </label>
        {exports && (
          <>
            <Button size="sm" variant="outline" disabled={!rows.length} onClick={() => void copy()}>
              Copy
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!rows.length}
              onClick={() => void downloadRecords(sheet(), 'spoc-sales-review', 'xlsx')}
            >
              Excel
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline">
                  Column visibility
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="max-h-80 w-64 overflow-auto p-2 text-xs">
                {cols.map(c => (
                  <label key={c.key} className="flex items-center gap-2 px-1 py-1 hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={!off.includes(c.key)}
                      onChange={e =>
                        setOff(o => (e.target.checked ? o.filter(k => k !== c.key) : [...o, c.key]))
                      }
                    />
                    {c.label}
                  </label>
                ))}
              </PopoverContent>
            </Popover>
          </>
        )}
        <label className="ml-auto flex items-center gap-1.5">
          Search:
          <Input
            value={text}
            onChange={e => {
              setText(e.target.value);
              setPage(1);
            }}
            className="h-8 w-52 text-[13px]"
          />
        </label>
      </div>
      <div className="crm-box crm-scroll max-h-[calc(100vh-240px)]">
        {/* every column in view, as in CASPA: headings wrap at the spaces */}
        <table className="crm-sheet min-w-[1240px] table-fixed [&_td]:px-1.5! [&_th]:px-1.5! [&_th]:text-[11px]! [&_th]:align-bottom [&_th]:tracking-normal! [&_th]:whitespace-normal! [&_th]:normal-case!">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-36" aria-sort={aria('')}>
                {heading('', 'Sales Person')}
              </th>
              {vis.map(c => (
                <th key={c.key} style={c.head} aria-sort={aria(c.key)}>
                  {heading(c.key, c.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!shown.length && (
              <tr>
                <td colSpan={vis.length + 1} className="py-8 text-center text-muted-foreground">
                  {term ? 'No matching records found.' : 'No data found for the selected filters.'}
                </td>
              </tr>
            )}
            {shown.map(r => (
              <tr key={r.id}>
                <td className="break-words">
                  {r.name}
                  {r.manager && (
                    <div className="text-[11px] text-muted-foreground">Manager: {r.manager}</div>
                  )}
                </td>
                {vis.map(c => (
                  <td key={c.key} className="font-semibold tabular" style={{ background: c.tint }}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="sticky bottom-0 bg-muted font-bold">
              <tr>
                <td>Grand Total</td>
                {vis.map(c => (
                  <td key={c.key} className="tabular">
                    {c.grand}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <span>
          Showing {all.length ? (at - 1) * (size || 0) + 1 : 0} to{' '}
          {(at - 1) * (size || 0) + shown.length} of {fmtNumber(all.length)} entries
          {term && ` (filtered from ${fmtNumber(rows.length)} total entries)`}
        </span>
        {pages > 1 && (
          <span className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={at <= 1} onClick={() => setPage(at - 1)}>
              Previous
            </Button>
            {at} / {pages}
            <Button
              size="sm"
              variant="outline"
              disabled={at >= pages}
              onClick={() => setPage(at + 1)}
            >
              Next
            </Button>
          </span>
        )}
      </div>
    </div>
  );
}

const WISE: Record<string, string> = {
  all: 'All Wise',
  date: 'Date Wise',
  month: 'Month Wise',
  duration: 'Duration Wise',
};

function SalesReviewPage() {
  const { state: f, set } = useUrlState(DEFAULTS);
  const params = useMemo(() => {
    const p: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) {
      if (Array.isArray(v)) {
        if (v.length) p[k] = v.join(',');
      } else if (v !== '') p[k] = String(v);
    }
    return p;
  }, [f]);
  const q = useQuery({
    queryKey: ['sales-review', params],
    queryFn: () => salesReviewApi.get(params),
    placeholderData: prev => prev,
  });
  const d = q.data;
  const [showFilters, setShowFilters] = useState(false);
  const [showGraph, setShowGraph] = useState(false);
  const [draft, setDraft] = useState<F>(f);
  const [drill, setDrill] = useState<Drill | null>(null);
  const edit = (patch: Partial<F>) => setDraft(x => ({ ...x, ...patch }));

  const now = new Date();
  const periodLabel =
    f.period === 'all'
      ? 'All time'
      : f.period === 'date'
        ? f.day || now.toLocaleDateString('en-CA')
        : f.period === 'month'
          ? `${MONTHS[(Number(f.month) || now.getMonth() + 1) - 1]} ${f.year || now.getFullYear()}`
          : `${f.from || '…'} → ${f.to || '…'}`;
  const on = Object.keys(DEFAULTS).filter(
    k => JSON.stringify(f[k as keyof F]) !== JSON.stringify(DEFAULTS[k as keyof F])
  ).length;

  /** a number that opens its own list; `who` empty = everyone in the report */
  const cell = (
    n: number,
    who: SalesReviewRow | null,
    label: string,
    extra: Record<string, string>,
    note?: string,
    color?: string
  ) =>
    n > 0 ? (
      <button
        type="button"
        className={cn(
          'hover:underline',
          color ? 'text-[var(--c)] dark:text-foreground' : 'text-primary'
        )}
        style={{ '--c': color } as CSSProperties}
        onClick={() =>
          setDrill({
            title: `${who?.name ?? 'Grand Total'} · ${label}`,
            params: { ...params, ...extra, ...(who && { person: who.id }) },
            note: who
              ? note
              : [note, 'a SPOC shared by two people is listed once'].filter(Boolean).join(' · '),
          })
        }
      >
        {fmtNumber(n)}
      </button>
    ) : (
      <span className="font-normal text-muted-foreground/60">0</span>
    );

  const statusCol = (label: string): Col => {
    const conn = label === 'Connected Calls';
    const extra = { what: 'status', col: conn ? '__conn' : label };
    const note = conn ? 'connected call marked in the period' : undefined;
    return {
      key: label,
      label,
      n: r => r.counts[label] ?? 0,
      cell: r => cell(r.counts[label] ?? 0, r, label, extra, note),
      grand: cell(d?.grand.counts[label] ?? 0, null, label, extra, note),
    };
  };
  const meetCol = (m: (typeof MEET)[number]): Col => {
    const extra = { what: 'meetings', view: m.key };
    const note = 'meetings they created, by meeting date';
    return {
      key: m.key,
      label: m.label,
      n: r => r.meet[m.key] ?? 0,
      cell: r => cell(r.meet[m.key] ?? 0, r, m.label, extra, note, m.fg),
      grand: cell(d?.grand.meet[m.key] ?? 0, null, m.label, extra, note),
      head: { background: m.fg, color: '#fff' },
      tint: `color-mix(in srgb, ${m.fg} 10%, transparent)`,
    };
  };
  const totalExtra = { what: 'status', col: '__total' };
  const totalNote = 'a SPOC with a status and a connected call counts twice in Total, once here';
  const names = d?.cols ?? [];
  const split = names.indexOf('In Discussion') + 1;
  const cols: Col[] = [
    ...names.slice(0, split).map(statusCol),
    ...MEET.map(meetCol),
    ...names.slice(split).map(statusCol),
    {
      key: '__total',
      label: 'Total',
      n: r => r.total,
      cell: r => cell(r.total, r, 'Total', totalExtra, totalNote),
      grand: cell(d?.grand.total ?? 0, null, 'Total', totalExtra, totalNote),
    },
  ];
  const grandOf = (c: Col) =>
    c.key === '__total'
      ? (d?.grand.total ?? 0)
      : (d?.grand.counts[c.key] ?? d?.grand.meet[c.key] ?? 0);

  // the sales people under the picked managers (CASPA narrows the list the same way)
  const underManager = (mgr: string[]) =>
    (d?.options.sales ?? []).filter(
      o => !mgr.length || mgr.includes(o.id) || (o.mgr && mgr.includes(o.mgr))
    );
  const categories = (d?.options.clientCategory ?? []).filter(o => o.bus.includes(draft.type));

  return (
    <div className="space-y-3 p-4">
      <PageTitle hint="Sales status by sales person">
        SPOC Sales Review (Sales Status) – {WISE[f.period]}
      </PageTitle>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          aria-expanded={showFilters}
          onClick={() => {
            setDraft(f);
            setShowFilters(s => !s);
          }}
        >
          <Filter /> {showFilters ? 'Hide Filters' : 'Show Filters'}
          {on > 0 && ` (${on} on)`}
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={showGraph}
          onClick={() => setShowGraph(s => !s)}
        >
          <BarChart3 /> {showGraph ? 'Hide Graph' : 'Show Graph'}
        </Button>
        {q.isFetching && d && <span className="text-xs text-muted-foreground">Updating…</span>}
      </div>

      {showFilters && d && (
        <form
          className="rounded-xl border bg-card p-3"
          onSubmit={e => {
            e.preventDefault();
            set(draft);
          }}
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
            {d.wide && (
              <Field label="Employee Status">
                <select
                  className={CONTROL}
                  value={draft.emp}
                  onChange={e => {
                    // other people to pick from: applied at once, as in CASPA
                    const next = { ...draft, emp: e.target.value, manager: [], sales: [] };
                    setDraft(next);
                    set(next);
                  }}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            )}
            <Field label="Filter Type">
              <select
                className={CONTROL}
                value={draft.period}
                onChange={e => edit({ period: e.target.value })}
              >
                <option value="all">All Wise</option>
                <option value="date">Date Wise</option>
                <option value="month">Month Wise</option>
                <option value="duration">Duration (Date Range)</option>
              </select>
            </Field>
            {draft.period === 'date' && (
              <Field label="Date">
                <Input
                  type="date"
                  value={draft.day || now.toLocaleDateString('en-CA')}
                  onChange={e => edit({ day: e.target.value })}
                />
              </Field>
            )}
            {draft.period === 'month' && (
              <>
                <Field label="Month">
                  <select
                    className={CONTROL}
                    value={draft.month || String(now.getMonth() + 1)}
                    onChange={e => edit({ month: e.target.value })}
                  >
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Year">
                  <select
                    className={CONTROL}
                    value={draft.year || String(now.getFullYear())}
                    onChange={e => edit({ year: e.target.value })}
                  >
                    {Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map(y => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            {draft.period === 'duration' && (
              <>
                <Field label="Start Date">
                  <Input
                    type="date"
                    value={draft.from}
                    onChange={e => edit({ from: e.target.value })}
                  />
                </Field>
                <Field label="End Date">
                  <Input
                    type="date"
                    value={draft.to}
                    onChange={e => edit({ to: e.target.value })}
                  />
                </Field>
              </>
            )}
            {d.wide && (
              <MultiPick
                label="Manager"
                value={draft.manager}
                options={d.options.manager}
                onChange={manager => {
                  const left = new Set(underManager(manager).map(o => o.id));
                  edit({ manager, sales: draft.sales.filter(id => left.has(id)) });
                }}
              />
            )}
            {(d.wide || d.options.sales.length > 1) && (
              <MultiPick
                label="Sales Person"
                value={draft.sales}
                options={underManager(draft.manager)}
                onChange={sales => edit({ sales })}
              />
            )}
            <MultiPick
              label="Service Line"
              value={draft.bu}
              options={d.options.serviceLine.map(s => ({ id: s, label: s }))}
              onChange={bu => edit({ bu })}
            />
            <MultiPick
              label="Sales Status"
              value={draft.st}
              options={d.options.salesStatus}
              onChange={st => edit({ st })}
            />
            <Field label="BU">
              <select
                className={CONTROL}
                value={draft.type}
                onChange={e => edit({ type: e.target.value, ccat: [], acred: [], dep: [] })}
              >
                <option value="">All Types</option>
                <option value="B2I">B2I</option>
                <option value="B2G">B2G</option>
                <option value="B2B">B2B (Enterprise)</option>
              </select>
            </Field>
            {draft.type === 'B2I' && (
              <MultiPick
                label="B2I – Accreditation Type"
                value={draft.acred}
                options={d.options.accreditation.map(a => ({ id: a, label: a }))}
                onChange={acred => edit({ acred })}
              />
            )}
            {draft.type === 'B2G' && (
              <MultiPick
                label="B2G – Department Category"
                value={draft.dep}
                options={d.options.departmentCategory.map(c => ({ id: c, label: c }))}
                onChange={dep => edit({ dep })}
              />
            )}
            {(draft.type === 'B2G' || draft.type === 'B2B') && (
              <MultiPick
                label={draft.type === 'B2G' ? 'B2G – Category' : 'B2B – Client Category'}
                value={draft.ccat}
                options={categories}
                onChange={ccat => edit({ ccat })}
              />
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <Button type="submit">
              <Filter /> Apply Filters
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setDraft(DEFAULTS);
                set(DEFAULTS);
              }}
            >
              <RotateCcw /> Clear All Filters
            </Button>
          </div>
        </form>
      )}

      {q.isError && (
        <p className="text-sm text-destructive">
          Could not load: {(q.error as Error).message}{' '}
          <button type="button" className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </p>
      )}
      {!d && !q.isError && <p className="text-sm text-muted-foreground">Loading…</p>}

      {d && (
        <>
          <div className="flex flex-wrap gap-2.5">
            {(
              [
                ['clients', d.cards.clients, 'Total Clients', 'with TaaS SPOCs'],
                ['total', d.cards.total, 'Total TaaS SPOCs', 'Service Line = TaaS'],
                ['updated', d.cards.updated, 'Updated SPOCs', periodLabel],
                ['unupdated', d.cards.unupdated, 'Un-Updated SPOCs', periodLabel],
              ] as const
            ).map(([k, n, label, sub]) => (
              <button
                key={k}
                type="button"
                className="flex flex-[1_1_180px] flex-col rounded-md border border-l-4 border-l-foreground bg-card px-3.5 py-2.5 text-left hover:shadow-md"
                onClick={() =>
                  setDrill({
                    title: `${label} (${sub})`,
                    params: { ...params, what: 'card', col: k },
                    note:
                      k === 'updated' || k === 'unupdated'
                        ? 'updated = status moved past New or a comment exists, last worked in the period'
                        : undefined,
                  })
                }
              >
                <span className="text-2xl leading-tight font-bold tabular">{fmtNumber(n)}</span>
                <span className="mt-0.5 text-[13px] font-semibold">{label}</span>
                <span className="text-[11px] text-muted-foreground">{sub}</span>
              </button>
            ))}
          </div>

          {showGraph && (
            <div className="rounded-xl border bg-card p-3">
              <p className="mb-1 text-center text-base font-bold">
                SPOC Sales Review – Totals by Status ({WISE[f.period]})
              </p>
              <ColumnChart
                data={d.cols.map(c => ({ label: c, n: d.grand.counts[c] ?? 0 }))}
                series={[{ key: 'n', label: 'Count', color: '#0b6b7a' }]}
                onSelect={c =>
                  setDrill({
                    title: `Grand Total · ${c}`,
                    params: {
                      ...params,
                      what: 'status',
                      col: c === 'Connected Calls' ? '__conn' : c,
                    },
                  })
                }
              />
            </div>
          )}

          <ReviewTable rows={d.rows} cols={cols} grandOf={grandOf} exports={d.wide} />
          <p className="text-[11px] text-muted-foreground">
            The period follows when each SPOC was last worked. A SPOC counts for each sales person
            on its client (else whoever added it), so one shared by two people counts twice in the
            Grand Total; its list shows each SPOC once.
          </p>
        </>
      )}

      {drill && <SalesReviewDrill drill={drill} onClose={() => setDrill(null)} />}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <SalesReviewPage />
    </RequirePermission>
  );
}
