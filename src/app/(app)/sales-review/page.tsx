// File: page.tsx
// Path: src/app/(app)/sales-review/page.tsx
//
// 📈 SPOC Sales Review — CASPA csr_sales_report_taas.php (the usertype-8 "Sales Report" pop-up).
//   • sales person × SPOC sales status, with the meetings and proposals each person created after "In Discussion"
//   • TaaS cards: clients, TaaS SPOCs, updated / un-updated in the period
//   • filters: employee status, period (all / date / month / duration) on when the SPOC was last worked,
//     manager, sales person, service line, sales status, client category
//   • every number opens the list behind it (CASPA's spoc_details_taas / spoc_meeting_details_taas pages)
// A SPOC counts for each sales person assigned to its client (else for whoever added it), as in CASPA.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageTitle } from '@/components/common/PageHeader';
import { ColumnChart } from '@/components/charts/Charts';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { ClientHistoryDialog } from '@/features/journey/Journey';
import { salesReviewApi } from '@/lib/api/endpoints';
import { useUrlState } from '@/lib/nav/url-state';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MeetKey, SalesReviewDrill } from '@/types/salesReview';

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
  ccat: [] as string[],
};
type F = typeof DEFAULTS;

const MEET: { key: MeetKey; label: string; bg: string; fg: string }[] = [
  { key: 'planned', label: 'Meeting Planned', bg: '#eff6ff', fg: '#0d6efd' },
  { key: 'planned_mql', label: 'Meeting Planned MQL', bg: '#dbeafe', fg: '#0a4fa6' },
  { key: 'completed', label: 'Meeting Completed', bg: '#f0fff4', fg: '#1a6b3c' },
  { key: 'completed_mql', label: 'Meeting Completed MQL', bg: '#dcfce7', fg: '#145c30' },
  { key: 'proposal_discussion', label: 'Proposal in Discussion', bg: '#fffbeb', fg: '#d97706' },
  { key: 'proposal_submitted', label: 'Proposal Submitted', bg: '#faf5ff', fg: '#6f42c1' },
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
const SELECT =
  'h-8 w-full rounded-md border bg-card px-1.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const istDay = (s: string | null) =>
  s
    ? new Date(s).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

type Drill = {
  title: string;
  params: Record<string, string>;
  note?: string;
};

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
    <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
      {label}
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={cn(SELECT, 'truncate text-left normal-case')}>
            {!value.length
              ? 'All'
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
    </label>
  );
}

function DrillDialog({ drill, onClose }: { drill: Drill; onClose: () => void }) {
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const q = useQuery({
    queryKey: ['sales-review', 'drill', drill.params],
    queryFn: () => salesReviewApi.drill(drill.params),
  });
  const d = q.data as SalesReviewDrill | undefined;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{drill.title}</DialogTitle>
          <DialogDescription>
            {d
              ? `${fmtNumber(d.total)} ${d.kind === 'meetings' ? 'meeting' : d.kind === 'clients' ? 'client' : 'SPOC'}${d.total === 1 ? '' : 's'}${d.total > d.rows.length ? ` · first ${fmtNumber(d.rows.length)} shown` : ''}`
              : q.isError
                ? 'Could not load'
                : 'Loading…'}
            {drill.note ? ` · ${drill.note}` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="crm-box crm-scroll max-h-[65vh]">
          {d?.kind === 'clients' && (
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="w-8">#</th>
                  <th>Client</th>
                  <th className="text-right">TaaS SPOCs</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={r.client_id}>
                    <td className="text-muted-foreground">{i + 1}</td>
                    <td>
                      <Link
                        href={`/clients/${r.client_id}`}
                        target="_blank"
                        className="text-primary hover:underline"
                      >
                        {r.client}
                      </Link>
                    </td>
                    <td className="text-right tabular">{r.spocs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d?.kind === 'meetings' && (
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="w-8">#</th>
                  <th>Meeting date</th>
                  <th>Meeting</th>
                  <th>Client</th>
                  <th>SPOC</th>
                  <th>Service line</th>
                  <th>Meeting status</th>
                  <th>Proposal status</th>
                  <th className="text-right">Proposal ₹</th>
                  <th>Created by</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="text-muted-foreground">{i + 1}</td>
                    <td className="whitespace-nowrap">{istDay(r.at)}</td>
                    <td className="min-w-40">{r.title}</td>
                    <td>
                      <Link
                        href={`/clients/${r.client_id}`}
                        target="_blank"
                        className="text-primary hover:underline"
                      >
                        {r.client}
                      </Link>
                    </td>
                    <td>
                      {r.spoc}
                      {r.designation && (
                        <div className="text-[11px] text-muted-foreground">{r.designation}</div>
                      )}
                    </td>
                    <td>{r.sl || '—'}</td>
                    <td>{r.meeting_status || '—'}</td>
                    <td>{r.proposal_status || '—'}</td>
                    <td className="text-right tabular">
                      {r.amount ? fmtNumber(Math.round(Number(r.amount))) : '—'}
                    </td>
                    <td>{r.created_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d?.kind === 'spocs' && (
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="w-8">#</th>
                  <th>SPOC</th>
                  <th>Client</th>
                  <th>Service line</th>
                  <th>Mobile / Email</th>
                  <th>Sales status</th>
                  <th>Connected call</th>
                  <th>Last worked</th>
                  <th>Added by</th>
                  <th>Counted for</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="text-muted-foreground">{i + 1}</td>
                    <td className="min-w-40">
                      <button
                        type="button"
                        className="text-left font-semibold hover:underline"
                        title="Client & SPOC history"
                        onClick={() => setHist({ id: r.client_id, name: r.client })}
                      >
                        {r.spoc || '(no name)'}
                      </button>
                      {r.designation && (
                        <div className="text-[11px] text-muted-foreground">{r.designation}</div>
                      )}
                    </td>
                    <td className="min-w-40">
                      <Link
                        href={`/clients/${r.client_id}`}
                        target="_blank"
                        className="text-primary hover:underline"
                      >
                        {r.client}
                      </Link>
                    </td>
                    <td>{r.sl || '—'}</td>
                    <td className="whitespace-nowrap">
                      {r.phone || '—'}
                      {r.email && (
                        <div className="text-[11px] text-muted-foreground">{r.email}</div>
                      )}
                    </td>
                    <td>{r.sales_status || '—'}</td>
                    <td className="whitespace-nowrap">
                      {r.connected
                        ? `Yes · ${istDay(r.call_at)}`
                        : r.connected === false
                          ? 'No'
                          : '—'}
                    </td>
                    <td className="whitespace-nowrap">{istDay(r.worked_at)}</td>
                    <td>{r.added_by}</td>
                    <td>{r.counted_for || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d && !d.rows.length && (
            <p className="p-6 text-center text-sm text-muted-foreground">Nothing here.</p>
          )}
        </div>
      </DialogContent>
      {hist && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
    </Dialog>
  );
}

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

  const now = new Date();
  const periodLabel =
    f.period === 'all'
      ? 'All time'
      : f.period === 'date'
        ? f.day || now.toISOString().slice(0, 10)
        : f.period === 'month'
          ? `${MONTHS[(Number(f.month) || now.getMonth() + 1) - 1]} ${f.year || now.getFullYear()}`
          : `${f.from || '…'} → ${f.to || '…'}`;
  const statusCols = (d?.cols ?? []).slice(0, (d?.cols ?? []).indexOf('In Discussion') + 1);
  const afterCols = (d?.cols ?? []).slice((d?.cols ?? []).indexOf('In Discussion') + 1);

  const open = (title: string, extra: Record<string, string>, note?: string) =>
    setDrill({ title, params: { ...params, ...extra }, note });
  const cell = (n: number, title: string, extra: Record<string, string>, note?: string) =>
    n > 0 ? (
      <button
        type="button"
        className="text-primary hover:underline"
        onClick={() => open(title, extra, note)}
      >
        {fmtNumber(n)}
      </button>
    ) : (
      <span className="text-muted-foreground/50">0</span>
    );
  const statusCell = (n: number, who: { id?: string; name: string }, col: string) =>
    cell(
      n,
      `${who.name} · ${col}`,
      {
        what: 'status',
        col: col === 'Connected Calls' ? '__conn' : col,
        ...(who.id ? { person: who.id } : {}),
      },
      col === 'Connected Calls' ? 'connected call marked in the period' : undefined
    );
  const meetCell = (n: number, who: { id?: string; name: string }, m: (typeof MEET)[number]) =>
    cell(
      n,
      `${who.name} · ${m.label}`,
      { what: 'meetings', view: m.key, ...(who.id ? { person: who.id } : {}) },
      'meetings they created, by meeting date'
    );
  const totalCell = (n: number, who: { id?: string; name: string }) =>
    cell(
      n,
      `${who.name} · all statuses`,
      { what: 'status', col: '__total', ...(who.id ? { person: who.id } : {}) },
      'a SPOC with a status and a connected call counts twice in Total, once here'
    );

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <PageTitle hint="CASPA SPOC Sales Review">
            📈 SPOC Sales Review (Sales Status) –{' '}
            {f.period === 'all' ? 'All' : f.period[0]!.toUpperCase() + f.period.slice(1)} Wise
          </PageTitle>
          <p className="text-xs text-muted-foreground">
            {periodLabel} · dated on when each SPOC was last worked · a SPOC counts for each sales
            person on its client (else whoever added it) ·{' '}
            {d ? (d.wide ? 'everyone' : 'your scope') : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraft(f);
              setShowFilters(s => !s);
            }}
          >
            <Filter /> {showFilters ? 'Hide Filters' : 'Show Filters'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowGraph(s => !s)}>
            <BarChart3 /> {showGraph ? 'Hide Graph' : 'Show Graph'}
          </Button>
        </div>
      </div>

      {showFilters && d && (
        <form
          className="rounded-xl border bg-card p-3"
          onSubmit={e => {
            e.preventDefault();
            set(draft);
          }}
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-4 xl:grid-cols-6">
            {d.wide && (
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Employee status
                <select
                  className={SELECT}
                  value={draft.emp}
                  onChange={e => setDraft(x => ({ ...x, emp: e.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            )}
            <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
              Period
              <select
                className={SELECT}
                value={draft.period}
                onChange={e => setDraft(x => ({ ...x, period: e.target.value }))}
              >
                <option value="all">All</option>
                <option value="date">Date</option>
                <option value="month">Month</option>
                <option value="duration">Duration</option>
              </select>
            </label>
            {draft.period === 'date' && (
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Date
                <Input
                  type="date"
                  className="h-8 text-xs"
                  value={draft.day}
                  onChange={e => setDraft(x => ({ ...x, day: e.target.value }))}
                />
              </label>
            )}
            {draft.period === 'month' && (
              <>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                  Month
                  <select
                    className={SELECT}
                    value={draft.month || String(now.getMonth() + 1)}
                    onChange={e => setDraft(x => ({ ...x, month: e.target.value }))}
                  >
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                  Year
                  <select
                    className={SELECT}
                    value={draft.year || String(now.getFullYear())}
                    onChange={e => setDraft(x => ({ ...x, year: e.target.value }))}
                  >
                    {Array.from({ length: 6 }, (_, i) => now.getFullYear() - i).map(y => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {draft.period === 'duration' && (
              <>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                  From
                  <Input
                    type="date"
                    className="h-8 text-xs"
                    value={draft.from}
                    onChange={e => setDraft(x => ({ ...x, from: e.target.value }))}
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                  To
                  <Input
                    type="date"
                    className="h-8 text-xs"
                    value={draft.to}
                    onChange={e => setDraft(x => ({ ...x, to: e.target.value }))}
                  />
                </label>
              </>
            )}
            {d.wide && (
              <MultiPick
                label="Manager"
                value={draft.manager}
                options={d.options.manager}
                onChange={v => setDraft(x => ({ ...x, manager: v }))}
              />
            )}
            {(d.wide || d.options.sales.length > 1) && (
              <MultiPick
                label="Sales person"
                value={draft.sales}
                options={d.options.sales}
                onChange={v => setDraft(x => ({ ...x, sales: v }))}
              />
            )}
            <MultiPick
              label="Service line (BU)"
              value={draft.bu}
              options={d.options.serviceLine.map(s => ({ id: s, label: s }))}
              onChange={v => setDraft(x => ({ ...x, bu: v }))}
            />
            <MultiPick
              label="Sales status"
              value={draft.st}
              options={d.options.salesStatus}
              onChange={v => setDraft(x => ({ ...x, st: v }))}
            />
            <MultiPick
              label="Client category"
              value={draft.ccat}
              options={d.options.clientCategory}
              onChange={v => setDraft(x => ({ ...x, ccat: v }))}
            />
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft(DEFAULTS);
                set(DEFAULTS);
              }}
            >
              Reset
            </Button>
            <Button type="submit" size="sm">
              Apply filters
            </Button>
          </div>
        </form>
      )}

      {q.isError && (
        <p className="text-sm text-destructive">Could not load: {(q.error as Error).message}</p>
      )}
      {!d && !q.isError && <p className="text-sm text-muted-foreground">Loading…</p>}

      {d && (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {(
              [
                ['clients', d.cards.clients, 'Total Clients', 'with TaaS SPOCs', '#0b5ed7'],
                ['total', d.cards.total, 'Total TaaS SPOCs', 'Service Line = TaaS', '#6f42c1'],
                ['updated', d.cards.updated, 'Updated SPOCs', periodLabel, '#198754'],
                ['unupdated', d.cards.unupdated, 'Un-Updated SPOCs', periodLabel, '#dc3545'],
              ] as const
            ).map(([k, n, label, sub, color]) => (
              <button
                key={k}
                type="button"
                className="rounded-lg border bg-card px-2 py-3 text-center hover:bg-muted/40"
                style={{ borderTop: `3px solid ${color}` }}
                onClick={() =>
                  open(
                    `${label} (${sub})`,
                    { what: 'card', col: k },
                    k === 'updated' || k === 'unupdated'
                      ? 'updated = status moved past New or a comment exists, last worked in the period'
                      : undefined
                  )
                }
              >
                <div className="text-2xl font-extrabold tabular" style={{ color }}>
                  {fmtNumber(n)}
                </div>
                <div className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">
                  {label}
                </div>
                <div className="text-[11px] text-muted-foreground">{sub}</div>
              </button>
            ))}
          </div>

          {showGraph && (
            <div className="rounded-xl border bg-card p-3">
              <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                SPOCs by sales status
              </p>
              <ColumnChart
                data={d.cols.map(c => ({ label: c, n: d.grand.counts[c] ?? 0 }))}
                series={[{ key: 'n', label: 'SPOCs', color: '#0b6b7a' }]}
                onSelect={c =>
                  open(`Everyone · ${c}`, {
                    what: 'status',
                    col: c === 'Connected Calls' ? '__conn' : c,
                  })
                }
              />
            </div>
          )}

          <div className="crm-box crm-scroll max-h-[calc(100vh-220px)]">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th>Sales Person</th>
                  {statusCols.map(c => (
                    <th key={c} className="text-right">
                      {c}
                    </th>
                  ))}
                  {MEET.map(m => (
                    <th
                      key={m.key}
                      className="text-right"
                      style={{ background: m.fg, color: '#fff' }}
                    >
                      {m.label}
                    </th>
                  ))}
                  {afterCols.map(c => (
                    <th key={c} className="text-right">
                      {c}
                    </th>
                  ))}
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {!d.rows.length && (
                  <tr>
                    <td
                      colSpan={d.cols.length + MEET.length + 2}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No SPOCs or meetings for these filters.
                    </td>
                  </tr>
                )}
                {d.rows.map(r => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      {r.name}
                      {r.manager && (
                        <div className="text-[11px] text-muted-foreground">
                          Manager: {r.manager}
                        </div>
                      )}
                    </td>
                    {statusCols.map(c => (
                      <td key={c} className="text-right tabular">
                        {statusCell(r.counts[c] ?? 0, r, c)}
                      </td>
                    ))}
                    {MEET.map(m => (
                      <td
                        key={m.key}
                        className="text-right font-semibold tabular"
                        style={{ background: m.bg }}
                      >
                        {meetCell(r.meet[m.key] ?? 0, r, m)}
                      </td>
                    ))}
                    {afterCols.map(c => (
                      <td key={c} className="text-right tabular">
                        {statusCell(r.counts[c] ?? 0, r, c)}
                      </td>
                    ))}
                    <td className="text-right font-semibold tabular">{totalCell(r.total, r)}</td>
                  </tr>
                ))}
                {d.rows.length > 0 && (
                  <tr className="bg-muted/60 font-semibold">
                    <td>Grand Total</td>
                    {statusCols.map(c => (
                      <td key={c} className="text-right tabular">
                        {statusCell(d.grand.counts[c] ?? 0, { name: 'Everyone' }, c)}
                      </td>
                    ))}
                    {MEET.map(m => (
                      <td key={m.key} className="text-right tabular" style={{ background: m.bg }}>
                        {meetCell(d.grand.meet[m.key] ?? 0, { name: 'Everyone' }, m)}
                      </td>
                    ))}
                    {afterCols.map(c => (
                      <td key={c} className="text-right tabular">
                        {statusCell(d.grand.counts[c] ?? 0, { name: 'Everyone' }, c)}
                      </td>
                    ))}
                    <td className="text-right tabular">
                      {totalCell(d.grand.total, { name: 'Everyone' })}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Grand totals add up each person&apos;s counts, so a SPOC shared by two sales people
            counts twice (as in CASPA); the list behind a grand total shows each SPOC once. Meeting
            MQL statuses are not in sift&apos;s meeting form yet, so those two columns stay 0.
          </p>
        </>
      )}

      {drill && <DrillDialog drill={drill} onClose={() => setDrill(null)} />}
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
