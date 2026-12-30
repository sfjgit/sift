// File: page.tsx
// Path: src/app/(app)/spoc-activity/page.tsx
//
// 📋 SPOC Activity — CASPA's activity dashboard (spoc_activity_dashboard.php): calls, comments, tasks,
// mails and meetings logged against the SPOCs you can see, across people and service lines.
//   • service-line tabs · activity cards · call-status outcome cards — every number is a filter
//   • charts, Activity by Person, SPOCs by Call Status, Call Status Change History (person × dev team;
//     a number lists exactly those SPOCs), Emails Sent, Emp-wise SPOC Call Status
//   • 🔔 Call back (No Answer / Busy / Switched Off, waiting longest first), ✎ Update call status
//   • the SPOC table: SPOC name → Client & SPOC history, client name → client page, counts → the entries
// Figures are cached for 15 minutes per person + filters, as CASPA does ("↻ Refresh now" skips it).
// Opened from the workspace locked to one service line (?sl=CSR&lock=1), like CASPA's pop-up.

'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { toast } from 'sonner';
import { Bell, Download, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageTitle } from '@/components/common/PageHeader';
import {
  bucketLabel,
  ColumnChart,
  DonutChart,
  HBarChart,
  TrendChart,
} from '@/components/charts/Charts';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { CallHistory, LogCallForm } from '@/features/calls/CallLog';
import { ClientHistoryDialog } from '@/features/journey/Journey';
import { SpocActivityDialog } from '@/features/spocs/SpocActivity';
import { spocActivityApi } from '@/lib/api/endpoints';
import { useUrlState } from '@/lib/nav/url-state';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SadClient, SadRow, SpocActivityDashboard } from '@/types/spocActivityDashboard';

const DEFAULTS = {
  sl: '',
  lock: false,
  addedBy: '',
  asales: '',
  sstatus: '',
  cstatus: [] as string[],
  cgroup: '',
  ccat: '',
  client: '',
  desig: '',
  state: '',
  role: '',
  activity: '',
  has: '',
  q: '',
  from: '',
  to: '',
  chgBy: '',
  chgSt: '',
  chgDev: '',
  sort: 'last',
  dir: 'desc',
  page: 1,
};
type F = typeof DEFAULTS;
const RESET: Partial<F> = Object.fromEntries(
  Object.entries(DEFAULTS).filter(([k]) => !['sl', 'lock', 'sort', 'dir'].includes(k))
) as Partial<F>;

/** CASPA's call status list, in its order; YES_OLD / NO_OLD = the older Yes / No records */
const CS: [string, string][] = [
  ['NO_ANSWER', 'No Answer'],
  ['BUSY', 'Busy'],
  ['SWITCHED_OFF', 'Switched Off'],
  ['WRONG_NUMBER', 'Wrong Number'],
  ['NUMBER_NOT_AVAILABLE', 'Number Not Available'],
  ['CONNECTED_NOT_RELEVANT', 'Connected - Not Relevant'],
  ['CONNECTED_ASK_TO_CALL_LATER', 'Connected - Ask to Call Later'],
  ['CONNECTED_INTERESTED', 'Connected - Interested'],
  ['CONNECTED_MEETING_REQUESTED', 'Connected - Meeting Requested'],
  ['MEETING_FIXED', 'Meeting Fixed'],
  ['EMAIL_PROPOSAL_REQUESTED', 'Email/Proposal Requested'],
  ['FOLLOW_UP_REQUIRED', 'Follow-up Required'],
  ['NOT_INTERESTED', 'Not Interested'],
  ['REFERRED_TO_ANOTHER_SPOC', 'Referred to Another SPOC'],
  ['DATA_CORRECTION_REQUIRED', 'Data Correction Required'],
  ['YES_OLD', 'Yes (old)'],
  ['NO_OLD', 'No (old)'],
];
const CS_LABEL: Record<string, string> = {
  ...Object.fromEntries(CS),
  __none: '(Not set)',
  '': '(Not set)',
};
const GROUP: Record<string, string> = {
  CONNECTED_INTERESTED: 'positive',
  CONNECTED_MEETING_REQUESTED: 'positive',
  MEETING_FIXED: 'positive',
  EMAIL_PROPOSAL_REQUESTED: 'positive',
  CONNECTED_ASK_TO_CALL_LATER: 'followup',
  FOLLOW_UP_REQUIRED: 'followup',
  REFERRED_TO_ANOTHER_SPOC: 'followup',
  NO_ANSWER: 'unreached',
  BUSY: 'unreached',
  SWITCHED_OFF: 'unreached',
  WRONG_NUMBER: 'unreached',
  NUMBER_NOT_AVAILABLE: 'unreached',
  DATA_CORRECTION_REQUIRED: 'unreached',
  CONNECTED_NOT_RELEVANT: 'negative',
  NOT_INTERESTED: 'negative',
};
const GROUPS = [
  { key: 'positive', label: 'Positive outcome', color: '#198754' },
  { key: 'followup', label: 'Follow-up / call later', color: '#d39e00' },
  { key: 'unreached', label: 'Not reached', color: '#6c757d' },
  { key: 'negative', label: 'Not interested / not relevant', color: '#dc3545' },
] as const;
const CHIP: Record<string, string> = {
  positive: 'bg-emerald-50 text-emerald-700',
  followup: 'bg-amber-50 text-amber-700',
  unreached: 'bg-slate-100 text-slate-600',
  negative: 'bg-red-50 text-red-700',
  other: 'bg-blue-50 text-blue-700',
};
// the SPOC's service line (what we sell). B2I / B2G are business units, not lines — CASPA mixed them in these tabs
const LINES = ['CSR', 'KaaS', 'TaaS', 'OEM'];
const LINE_DOT: Record<string, string> = {
  CSR: '#0b5ed7',
  KaaS: '#6f42c1',
  TaaS: '#d39e00',
  B2I: '#0b7a5b',
  B2G: '#d92d20',
  OEM: '#344054',
};
const SELECT =
  'h-8 w-full rounded-md border bg-card px-1.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const ist = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const csGroup = (cs: string) => (cs ? (GROUP[cs] ?? 'other') : 'none');

function CsChip({ cs }: { cs: string }) {
  if (!cs) return <span className="text-muted-foreground/50">—</span>;
  return (
    <span
      className={cn(
        'inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        CHIP[csGroup(cs)]
      )}
    >
      {CS_LABEL[cs] ?? cs}
    </span>
  );
}

/** a CASPA section: title, hint, Hide / View remembered per section */
function Section({
  id,
  title,
  badge,
  hint,
  open: dflt,
  children,
}: {
  id: string;
  title: string;
  badge?: string;
  hint: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => {
    try {
      const v = typeof window === 'undefined' ? null : localStorage.getItem(`sad_sec_${id}`);
      return v === null ? !!dflt : v === '1';
    } catch {
      return !!dflt;
    }
  });
  const toggle = () => {
    setOpen(o => {
      try {
        localStorage.setItem(`sad_sec_${id}`, o ? '0' : '1');
      } catch {}
      return !o;
    });
  };
  return (
    <section className="rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold">
          {title}
          {badge && (
            <span className="ml-2 rounded bg-cyan-600 px-1.5 py-0.5 text-[11px] text-white">
              {badge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {hint}
          <Button size="sm" variant="outline" className="h-6 rounded-full px-3" onClick={toggle}>
            {open ? 'Hide' : 'View'}
          </Button>
        </div>
      </div>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

function Stat({
  value,
  label,
  sub,
  color,
  on,
  onClick,
  bar,
}: {
  value: number;
  label: string;
  sub?: ReactNode;
  color?: string;
  on?: boolean;
  onClick?: () => void;
  bar?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-card px-2 py-3 text-center',
        on && 'ring-2 ring-cyan-700'
      )}
      style={bar ? { borderTop: `3px solid ${bar}` } : undefined}
    >
      <button
        type="button"
        disabled={!onClick}
        onClick={onClick}
        className="text-2xl font-extrabold tabular underline-offset-4 enabled:hover:underline"
        style={{ color }}
      >
        {fmtNumber(value)}
      </button>
      <div className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">{label}</div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function ClientsDialog({
  params,
  mode: initial,
  onClose,
  onSpocs,
  onClient,
}: {
  params: Record<string, unknown>;
  mode: 'all' | 'with' | 'without';
  onClose: () => void;
  onSpocs: (id: string) => void;
  onClient: (c: { id: string; name: string }) => void;
}) {
  const [mode, setMode] = useState(initial);
  const [find, setFind] = useState('');
  const [typed] = useDebounce(find.trim(), 300);
  const ask = {
    ccat: params.ccat || undefined,
    sl: params.sl || undefined,
    mode,
    q: typed || undefined,
  };
  const q = useInfiniteQuery({
    queryKey: ['spoc-activity', 'clients', ask],
    queryFn: ({ pageParam }) => spocActivityApi.clients({ ...ask, page: pageParam, limit: 100 }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.length * 100 < last.total ? pages.length + 1 : undefined,
    placeholderData: keepPreviousData,
  });
  const items = q.data?.pages.flatMap(p => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Clients</DialogTitle>
          <DialogDescription>
            {q.isError
              ? 'Could not load the clients.'
              : q.data
                ? `Showing ${fmtNumber(items.length)} of ${fmtNumber(total)} client${total === 1 ? '' : 's'}`
                : 'Loading…'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            value={find}
            onChange={e => setFind(e.target.value)}
            placeholder="Search client, category, industry"
            className="h-8 w-64"
          />
          <select
            className={cn(SELECT, 'w-40')}
            value={mode}
            onChange={e => setMode(e.target.value as typeof mode)}
          >
            <option value="all">All</option>
            <option value="with">With SPOCs</option>
            <option value="without">Without SPOCs</option>
          </select>
        </div>
        <div className="crm-box crm-scroll max-h-[60vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-8">#</th>
                <th>Client</th>
                <th>Category</th>
                <th>Industry</th>
                <th className="text-right">SPOCs</th>
                <th>SPOC added by</th>
              </tr>
            </thead>
            <tbody>
              {q.data && !items.length && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    No clients.
                  </td>
                </tr>
              )}
              {items.map((c: SadClient, i) => (
                <tr key={c.id}>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td>
                    <button
                      type="button"
                      className="text-left text-primary hover:underline"
                      onClick={() => onClient({ id: c.id, name: c.name })}
                    >
                      {c.name}
                    </button>
                  </td>
                  <td>{c.cat || '—'}</td>
                  <td>{c.ind || '—'}</td>
                  <td className="text-right tabular">
                    {c.spocs ? (
                      <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() => onSpocs(c.id)}
                      >
                        {c.spocs}
                      </button>
                    ) : (
                      0
                    )}
                  </td>
                  <td>{c.sales || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
                : `Load ${fmtNumber(Math.min(100, total - items.length))} more`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SpocActivityPage() {
  const qc = useQueryClient();
  const { state: f, set } = useUrlState(DEFAULTS);
  const [fresh, setFresh] = useState(0);
  const params = useMemo(() => {
    const p: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(f)) {
      if (k === 'lock') continue;
      if (Array.isArray(v)) {
        if (v.length) p[k] = v.join(',');
      } else if (v !== '' && v !== null) p[k] = v;
    }
    return p;
  }, [f]);
  const q = useQuery({
    queryKey: ['spoc-activity', params, fresh],
    queryFn: () => spocActivityApi.get(fresh ? { ...params, nocache: 1 } : params),
    placeholderData: prev => prev,
  });
  const d = q.data as SpocActivityDashboard | undefined;
  const go = (patch: Partial<F>) => set({ page: 1, ...patch });
  const refresh = () => {
    setFresh(Date.now());
    qc.invalidateQueries({ queryKey: ['spoc-activity'] });
  };

  // dialogs
  const [csFor, setCsFor] = useState<SadRow | null>(null);
  const [cb, setCb] = useState(false);
  const [clients, setClients] = useState<null | 'all' | 'with' | 'without'>(null);
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const [act, setAct] = useState<{ id: string; tab: 'comment' | 'task' | 'emails' } | null>(null);
  const [calls, setCalls] = useState<SadRow | null>(null);
  const [exporting, setExporting] = useState(false);

  // the filter form edits a draft; Apply writes it to the URL
  const [draft, setDraft] = useState(f);
  useEffect(() => setDraft(f), [f]);
  const [csOpen, setCsOpen] = useState(false);

  const lineN = (l: string) => d?.lines.find(x => x.sl.toLowerCase() === l.toLowerCase())?.n ?? 0;
  const allN = d?.lines.reduce((a, x) => a + x.n, 0) ?? 0;
  const lines = [...LINES, ...(d?.lines.map(x => x.sl).filter(x => !LINES.includes(x)) ?? [])];
  const c = d?.cards;
  const chips: string[] = [];
  if (f.client) chips.push('one client');
  if (f.chgSt || f.chgBy || f.chgDev)
    chips.push(
      [
        f.chgSt && `moved to ${CS_LABEL[f.chgSt]}`,
        f.chgBy && `by ${d?.changes.rows.find(r => r.byId === f.chgBy)?.by ?? 'one person'}`,
        f.chgDev &&
          `dev: ${f.chgDev === '__none' ? 'no dev' : (d?.changes.rows.find(r => r.dev === f.chgDev)?.devName ?? '—')}`,
      ]
        .filter(Boolean)
        .join(' ')
    );
  if (f.cgroup)
    chips.push(`call status: ${GROUPS.find(g => g.key === f.cgroup)?.label ?? f.cgroup}`);
  if (f.asales)
    chips.push(`assigned: ${d?.options.assignedSales.find(o => o.id === f.asales)?.label ?? '—'}`);

  const sortBtn = (key: string, label: string) => (
    <button
      type="button"
      className="tracking-[inherit] whitespace-nowrap uppercase hover:underline"
      onClick={() =>
        set({ sort: key, dir: f.sort === key && f.dir === 'desc' ? 'asc' : 'desc', page: 1 })
      }
    >
      {label}
      {f.sort === key ? (f.dir === 'desc' ? ' ▾' : ' ▴') : ''}
    </button>
  );
  const num = (v: number, onClick?: () => void) =>
    v > 0 ? (
      <button type="button" className="text-primary underline decoration-dotted" onClick={onClick}>
        {fmtNumber(v)}
      </button>
    ) : (
      <span className="text-muted-foreground/50">0</span>
    );

  const chgCols = CS.map(([k]) => k).filter(k => d?.changes.rows.some(r => r.st[k]));
  const empCols = [...CS.map(([k]) => k), '__none'].filter(k => d?.emp.some(e => e.cs[k]));
  const cbTotal = Object.values(d?.callback.counts ?? {}).reduce((a, n) => a + n, 0);

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <PageTitle hint="CASPA SPOC Activity dashboard">📋 SPOC Activity</PageTitle>
          <p className="text-xs text-muted-foreground">
            {f.lock && f.sl ? `${f.sl} service line` : 'All service lines'} · calls, comments,
            tasks, mails and meetings logged against SPOCs ·{' '}
            {d ? (d.wide ? 'everyone’s SPOCs' : 'your scope') : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            Figures refresh every 15 min
            {d?.cachedAt ? ` (from ${ist(d.cachedAt)})` : ''} ·{' '}
            <button type="button" className="text-primary hover:underline" onClick={refresh}>
              ↻ Refresh now
            </button>
          </span>
          {cbTotal > 0 && (
            <Button
              size="sm"
              className="bg-amber-400 text-black hover:bg-amber-300"
              onClick={() => setCb(true)}
            >
              <Bell /> Call back{' '}
              <span className="rounded bg-white/70 px-1.5">{fmtNumber(cbTotal)}</span>
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => set({ ...RESET })}>
            <RotateCcw /> Clear filters
          </Button>
          {d?.isAdmin && (
            <Button
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  await spocActivityApi.exportCsv(params);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : 'Export failed');
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download /> {exporting ? 'Exporting…' : 'Export CSV'}
            </Button>
          )}
        </div>
      </div>

      {/* service line tabs */}
      <div className="flex flex-wrap gap-2">
        {!f.lock && (
          <button
            type="button"
            onClick={() => go({ sl: '' })}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold',
              !f.sl ? 'border-cyan-700 bg-cyan-700 text-white' : 'bg-card'
            )}
          >
            All service lines <b className="ml-1">{fmtNumber(allN)}</b>
          </button>
        )}
        {lines
          .filter(l => (f.lock ? l.toLowerCase() === f.sl.toLowerCase() : true))
          .filter(l => LINES.includes(l) || lineN(l) > 0)
          .map(l => (
            <button
              key={l}
              type="button"
              onClick={() => go({ sl: l })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
                f.sl.toLowerCase() === l.toLowerCase()
                  ? 'border-cyan-700 bg-cyan-700 text-white'
                  : 'bg-card'
              )}
            >
              <span
                className="size-2 rounded-full"
                style={{ background: LINE_DOT[l] ?? '#98a2b3' }}
              />
              {l} <b>{fmtNumber(lineN(l))}</b>
            </button>
          ))}
        {q.isFetching && (
          <span className="self-center text-xs text-muted-foreground">Loading…</span>
        )}
      </div>

      {q.isError && (
        <p className="text-sm text-destructive">Could not load: {(q.error as Error).message}</p>
      )}

      {c && d && (
        <>
          {/* activity cards */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5 xl:grid-cols-9">
            <Stat
              value={d.clients.total}
              label="Total clients"
              onClick={() => setClients('all')}
              sub={
                <>
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => setClients('with')}
                  >
                    {fmtNumber(d.clients.withSpocs)}
                  </button>{' '}
                  with SPOCs ·{' '}
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => setClients('without')}
                  >
                    {fmtNumber(Math.max(0, d.clients.total - d.clients.withSpocs))}
                  </button>{' '}
                  without
                </>
              }
            />
            <Stat
              value={c.total}
              label="Total SPOCs in scope"
              onClick={() => go({ activity: '' })}
            />
            <Stat
              value={c.with_act}
              label="SPOCs with activity"
              on={f.activity === 'with'}
              onClick={() => go({ activity: 'with' })}
            />
            {(
              [
                ['comments', c.comments, 'Comments', '#0d6efd'],
                ['topen', c.t_open, 'Open tasks', '#d39e00'],
                ['tinprog', c.t_inprog, 'In progress', '#1c8adb'],
                ['tclosed', c.t_closed, 'Closed tasks', '#198754'],
                ['emails', c.emails, 'Emails logged', '#6f42c1'],
              ] as const
            ).map(([k, v, label, color]) => (
              <Stat
                key={k}
                value={v}
                label={label}
                color={color}
                on={f.has === k}
                onClick={() => go({ has: f.has === k ? '' : k })}
              />
            ))}
            <Stat
              value={Math.max(0, c.total - c.with_act)}
              label="No activity yet"
              color="#dc3545"
              on={f.activity === 'without'}
              onClick={() => go({ activity: 'without' })}
            />
          </div>

          {/* call status cards */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
            <Stat
              value={c.cs_set}
              label="Call status set"
              color="#6f42c1"
              bar="#6f42c1"
              onClick={() => go({ has: 'csset', cgroup: '', cstatus: [] })}
              sub={
                <>
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => go({ has: 'calls' })}
                  >
                    {fmtNumber(c.calls)}
                  </button>{' '}
                  status changes logged
                </>
              }
            />
            {GROUPS.map(g => (
              <Stat
                key={g.key}
                value={c[`cs_${g.key}` as keyof typeof c]}
                label={g.label}
                color={g.color}
                bar={g.color}
                on={f.cgroup === g.key}
                onClick={() =>
                  go(f.cgroup === g.key ? { cgroup: '' } : { cgroup: g.key, cstatus: [] })
                }
              />
            ))}
            <Stat
              value={c.meetings}
              label="Meetings logged"
              color="#0b6b7a"
              bar="#0b6b7a"
              on={f.has === 'meetings'}
              onClick={() => go({ has: f.has === 'meetings' ? '' : 'meetings' })}
            />
          </div>

          <Section
            id="charts"
            title="Charts"
            hint="Call status outcome · activity logged · last activity by month · click to list those SPOCs"
          >
            <div className="grid gap-3 lg:grid-cols-3">
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                  Call status outcome
                </p>
                <DonutChart
                  data={[
                    ...GROUPS.map(g => ({
                      key: g.key,
                      label: g.label,
                      value: c[`cs_${g.key}` as keyof typeof c],
                      color: g.color,
                    })),
                    { key: 'other', label: 'Other', value: c.cs_other, color: '#0b6b7a' },
                    {
                      key: 'none',
                      label: 'Not set',
                      value: Math.max(0, c.total - c.cs_set),
                      color: '#dee2e6',
                    },
                  ]}
                  onSelect={k => go({ cgroup: k, cstatus: [] })}
                />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                  Activity logged
                </p>
                <ColumnChart
                  data={[
                    { label: 'Comments', key: 'comments', n: c.comments },
                    { label: 'Open tasks', key: 'topen', n: c.t_open },
                    { label: 'In progress', key: 'tinprog', n: c.t_inprog },
                    { label: 'Closed tasks', key: 'tclosed', n: c.t_closed },
                    { label: 'Emails', key: 'emails', n: c.emails },
                    { label: 'Meetings', key: 'meetings', n: c.meetings },
                    { label: 'Call status changes', key: 'calls', n: c.calls },
                  ]}
                  series={[{ key: 'n', label: 'Entries', color: '#0b6b7a' }]}
                  onSelect={x => {
                    const k = {
                      Comments: 'comments',
                      'Open tasks': 'topen',
                      'In progress': 'tinprog',
                      'Closed tasks': 'tclosed',
                      Emails: 'emails',
                      Meetings: 'meetings',
                      'Call status changes': 'calls',
                    }[x];
                    if (k) go({ has: k });
                  }}
                />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">
                  SPOCs by last activity (12 months)
                </p>
                <TrendChart
                  data={d.months.map(m => ({ bucket: `${m.m}-01`, n: m.n }))}
                  series={[{ key: 'n', label: 'SPOCs', color: '#6f42c1' }]}
                  xFormatter={bucketLabel('month')}
                />
              </div>
            </div>
          </Section>

          <Section
            id="person"
            title="Activity by Person"
            hint="Comments + tasks + emails + call status changes, by who did them, for these filters (top 15)"
          >
            {d.people.length ? (
              <HBarChart
                data={d.people.map(p => ({ key: p.name, label: p.name, n: p.n }))}
                series={[{ key: 'n', label: 'Entries', color: '#17a2b8' }]}
                labelWidth={170}
              />
            ) : (
              <p className="text-xs text-muted-foreground">No logged activity for these filters.</p>
            )}
          </Section>

          <Section
            id="cs"
            title="SPOCs by Call Status"
            hint={
              <>
                SPOC count per call status · Not set:{' '}
                <b>{fmtNumber(d.callStatus.find(x => !x.cs)?.n ?? 0)}</b> · click a bar
              </>
            }
          >
            <HBarChart
              data={d.callStatus
                .filter(x => x.cs)
                .map(x => ({ key: x.cs, label: CS_LABEL[x.cs] ?? x.cs, n: x.n }))}
              series={[{ key: 'n', label: 'SPOCs', color: '#17a2b8' }]}
              onSelect={k => go({ cstatus: [k], cgroup: '' })}
              labelWidth={200}
            />
          </Section>

          <Section
            id="chg"
            open
            title="Call Status Change History"
            badge={`${fmtNumber(d.changes.n)} changes`}
            hint="SPOCs each person moved to each call status, per dev team · click a number to list exactly those SPOCs"
          >
            {d.changes.rows.length ? (
              <>
                <div className="crm-box crm-scroll max-h-[50vh]">
                  <table className="crm-sheet">
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th>Changed By</th>
                        <th>Dev Team</th>
                        <th className="text-right">Total SPOCs</th>
                        {chgCols.map(k => (
                          <th key={k} className="text-right">
                            {CS_LABEL[k]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.changes.rows.map((r, i) => {
                        const first = i === 0 || d.changes.rows[i - 1]!.byId !== r.byId;
                        const dev = r.dev || '__none';
                        return (
                          <tr
                            key={`${r.byId}|${r.dev}`}
                            className={first ? 'border-t-2' : undefined}
                          >
                            <td className={first ? 'font-medium' : 'text-muted-foreground'}>
                              {r.by}
                            </td>
                            <td>
                              {r.dev ? (
                                r.devName
                              ) : (
                                <span className="text-muted-foreground/60">— no dev</span>
                              )}
                            </td>
                            <td className="text-right tabular">
                              {num(r.total, () =>
                                go({ ...RESET, sl: f.sl, addedBy: r.byId, chgDev: dev })
                              )}
                            </td>
                            {chgCols.map(k => (
                              <td key={k} className="text-right tabular">
                                {num(r.st[k] ?? 0, () =>
                                  go({
                                    cstatus: [],
                                    has: '',
                                    cgroup: '',
                                    chgBy: r.byId,
                                    chgSt: k,
                                    chgDev: dev,
                                  })
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      <tr className="bg-muted/60 font-semibold">
                        <td>Total</td>
                        <td>
                          {(() => {
                            const n = new Set(d.changes.rows.filter(r => r.dev).map(r => r.dev))
                              .size;
                            return n ? `${n} dev${n === 1 ? '' : 's'}` : '';
                          })()}
                        </td>
                        <td className="text-right tabular">{fmtNumber(d.changes.spocsTotal)}</td>
                        {chgCols.map(k => (
                          <td key={k} className="text-right tabular">
                            {num(d.changes.total[k] ?? 0, () =>
                              go({
                                cstatus: [],
                                has: '',
                                cgroup: '',
                                chgBy: '',
                                chgDev: '',
                                chgSt: k,
                              })
                            )}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Numbers are SPOCs, not changes (a SPOC set to the same status twice counts once).
                  Only real changes are counted. A SPOC whose client has two devs shows under both;
                  the Total row counts it once.
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                No call status changes logged for these filters.
              </p>
            )}
          </Section>

          <Section
            id="mail"
            title="Emails Sent"
            badge={`${fmtNumber(d.mails.n)} emails`}
            hint="Emails logged per person · dates = when the email was sent"
          >
            {d.mails.rows.length ? (
              <div className="crm-box crm-scroll max-h-[40vh]">
                <table className="crm-sheet">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th>Sent By</th>
                      <th className="text-right">Emails Sent</th>
                      <th className="text-right">SPOCs Emailed</th>
                      <th>Last Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.mails.rows.map(m => (
                      <tr key={m.name}>
                        <td>{m.name}</td>
                        <td className="text-right tabular">
                          {num(m.n, () => go({ has: 'emails' }))}
                        </td>
                        <td className="text-right tabular">
                          {num(m.spocs, () => go({ has: 'emails' }))}
                        </td>
                        <td>{ist(m.last) || '—'}</td>
                      </tr>
                    ))}
                    <tr className="bg-muted/60 font-semibold">
                      <td>Total</td>
                      <td className="text-right tabular">{fmtNumber(d.mails.n)}</td>
                      <td className="text-right tabular">
                        {fmtNumber(d.mails.rows.reduce((a, m) => a + m.spocs, 0))}
                      </td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No emails logged for these filters.</p>
            )}
          </Section>

          <Section
            id="emp"
            title="Emp-wise SPOC Call Status"
            hint="SPOC count per assigned emp × call status · click a number to list those SPOCs"
          >
            {d.emp.length ? (
              <div className="crm-box crm-scroll max-h-[50vh]">
                <table className="crm-sheet">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th>Assigned Emp</th>
                      {empCols.map(k => (
                        <th key={k} className="text-right">
                          {CS_LABEL[k]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.emp.map(e => (
                      <tr key={e.id}>
                        <td>{e.name}</td>
                        {empCols.map(k => (
                          <td key={k} className="text-right tabular">
                            {num(e.cs[k] ?? 0, () =>
                              go(
                                d.wide
                                  ? { asales: e.id, cstatus: [k], cgroup: '' }
                                  : { addedBy: e.id, cstatus: [k], cgroup: '' }
                              )
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="bg-muted/60 font-semibold">
                      <td>Total</td>
                      {empCols.map(k => (
                        <td key={k} className="text-right tabular">
                          {num(
                            d.emp.reduce((a, e) => a + (e.cs[k] ?? 0), 0),
                            () => go({ cstatus: [k], cgroup: '' })
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No assigned emp on these SPOCs.</p>
            )}
          </Section>

          {/* filters */}
          <form
            className="rounded-xl border bg-card p-3"
            onSubmit={e => {
              e.preventDefault();
              go({ ...draft });
            }}
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-4 xl:grid-cols-6">
              {(
                [
                  ['Service line', f.lock ? null : 'sl', [['', 'All'], ...lines.map(l => [l, l])]],
                  [
                    'Added by',
                    'addedBy',
                    [['', 'All (in your scope)'], ...d.options.addedBy.map(o => [o.id, o.label])],
                  ],
                  [
                    'SPOC status',
                    'sstatus',
                    [
                      ['', 'All'],
                      ['__none', '— Not set —'],
                      ...d.options.salesStatus.map(o => [o.id, o.label]),
                    ],
                  ],
                  [
                    'Activity',
                    'activity',
                    [
                      ['', 'All'],
                      ['with', 'With activity'],
                      ['without', 'No activity yet'],
                    ],
                  ],
                  [
                    'Client category',
                    'ccat',
                    [
                      ['', 'All'],
                      ['__none', '— Not set —'],
                      ...d.options.clientCategory.map(o => [o.id, o.label]),
                    ],
                  ],
                  [
                    'SPOC state',
                    'state',
                    [['', 'All (in your scope)'], ...d.options.state.map(s => [s, s])],
                  ],
                  [
                    'SPOC role',
                    'role',
                    [['', 'All (in your scope)'], ...d.options.role.map(o => [o.id, o.label])],
                  ],
                ] as [string, keyof F | null, string[][]][]
              ).map(([label, key, opts]) => (
                <label
                  key={label}
                  className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase"
                >
                  {label}
                  {key ? (
                    <select
                      className={SELECT}
                      value={String(draft[key] ?? '')}
                      onChange={e => setDraft(x => ({ ...x, [key]: e.target.value }))}
                    >
                      {opts.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="flex h-8 items-center rounded-md border bg-muted px-2 text-xs normal-case">
                      {f.sl}
                    </span>
                  )}
                </label>
              ))}
              <label className="relative flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Call status
                <button
                  type="button"
                  className={cn(SELECT, 'text-left normal-case')}
                  onClick={() => setCsOpen(o => !o)}
                >
                  {!draft.cstatus.length
                    ? 'All'
                    : draft.cstatus.length === 1
                      ? CS_LABEL[draft.cstatus[0]!]
                      : `${draft.cstatus.length} selected`}
                </button>
                {csOpen && (
                  <div className="absolute top-full left-0 z-30 mt-1 max-h-96 w-72 overflow-auto rounded-md border bg-popover p-2 text-xs font-normal normal-case shadow-lg">
                    <div className="mb-1 flex justify-around">
                      <button
                        type="button"
                        className="hover:underline"
                        onClick={() =>
                          setDraft(x => ({ ...x, cstatus: [...CS.map(([k]) => k), '__none'] }))
                        }
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="hover:underline"
                        onClick={() => setDraft(x => ({ ...x, cstatus: [] }))}
                      >
                        Deselect All
                      </button>
                    </div>
                    {[...CS, ['__none', '(Not set)'] as [string, string]].map(([k, l], i) => (
                      <label
                        key={k}
                        className={cn(
                          'flex items-center gap-2 px-1 py-1 hover:bg-muted',
                          i === 15 && 'mt-1 border-t pt-2'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={draft.cstatus.includes(k)}
                          onChange={e =>
                            setDraft(x => ({
                              ...x,
                              cstatus: e.target.checked
                                ? [...x.cstatus, k]
                                : x.cstatus.filter(v => v !== k),
                            }))
                          }
                        />
                        {l}
                      </label>
                    ))}
                  </div>
                )}
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                SPOC designation
                <Input
                  list="sad-desig"
                  className="h-8 text-xs normal-case"
                  placeholder="All (type to pick)"
                  value={draft.desig}
                  onChange={e => setDraft(x => ({ ...x, desig: e.target.value }))}
                />
                <datalist id="sad-desig">
                  {d.options.designation.map(v => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Last activity from
                <Input
                  type="date"
                  className="h-8 text-xs"
                  value={draft.from}
                  onChange={e => setDraft(x => ({ ...x, from: e.target.value }))}
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Last activity to
                <Input
                  type="date"
                  className="h-8 text-xs"
                  value={draft.to}
                  onChange={e => setDraft(x => ({ ...x, to: e.target.value }))}
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                Search
                <Input
                  className="h-8 text-xs normal-case"
                  placeholder="SPOC, client, email, mobile"
                  value={draft.q}
                  onChange={e => setDraft(x => ({ ...x, q: e.target.value }))}
                />
              </label>
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => (setCsOpen(false), set({ ...RESET }))}
              >
                Reset
              </Button>
              <Button type="submit" size="sm" onClick={() => setCsOpen(false)}>
                Apply filters
              </Button>
            </div>
          </form>

          {/* the SPOCs */}
          <div className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-xs">
              <div>
                <b>{fmtNumber(d.total)}</b> SPOC{d.total === 1 ? '' : 's'}
                {chips.map(t => (
                  <span key={t} className="ml-2">
                    · {t}
                  </span>
                ))}
                {chips.length > 0 && (
                  <button
                    type="button"
                    className="ml-2 text-primary hover:underline"
                    onClick={() =>
                      go({ client: '', chgBy: '', chgSt: '', chgDev: '', cgroup: '', asales: '' })
                    }
                  >
                    clear
                  </button>
                )}
              </div>
              <span className="text-muted-foreground">
                Page {d.page} of {d.pages} · {d.pageSize} per page
              </span>
            </div>
            <div className="crm-scroll max-h-[calc(100vh-140px)] overflow-auto">
              <table className="crm-sheet">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="w-8">#</th>
                    <th>Added by</th>
                    <th>Dev team</th>
                    <th>{sortBtn('name', 'SPOC')}</th>
                    <th>{sortBtn('client', 'Client')}</th>
                    <th>{sortBtn('ccat', 'Client category')}</th>
                    <th className="text-right">CSR spent</th>
                    <th>{sortBtn('ind', 'Industry')}</th>
                    <th>{sortBtn('line', 'Service line')}</th>
                    <th>Mobile / Email</th>
                    <th>SPOC location</th>
                    <th className="text-right">Approx distance</th>
                    <th>{sortBtn('ss', 'SPOC status')}</th>
                    <th>{sortBtn('cs', 'Call status')}</th>
                    <th className="text-right">{sortBtn('com', 'Comments')}</th>
                    <th>{sortBtn('task', 'Tasks')}</th>
                    <th className="text-right">{sortBtn('mail', 'Emails')}</th>
                    <th className="text-right">{sortBtn('meet', 'Meetings')}</th>
                    <th>{sortBtn('last', 'Last activity')}</th>
                  </tr>
                </thead>
                <tbody>
                  {!d.rows.length && (
                    <tr>
                      <td colSpan={19} className="py-8 text-center text-muted-foreground">
                        No SPOCs match these filters. Clear a filter or pick another service line.
                      </td>
                    </tr>
                  )}
                  {d.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="text-muted-foreground">{(d.page - 1) * d.pageSize + i + 1}</td>
                      <td className="whitespace-nowrap">{r.added_by}</td>
                      <td className="max-w-48 truncate" title={r.dev_names}>
                        {r.dev_names || <span className="text-muted-foreground/50">—</span>}
                      </td>
                      <td className="min-w-40">
                        <button
                          type="button"
                          className="text-left font-semibold hover:underline"
                          title="Client & SPOC history"
                          onClick={() => setHist({ id: r.client_id, name: r.client_name })}
                        >
                          {r.name || '(no name)'}
                        </button>
                        {r.designation && (
                          <div className="text-[11px] text-muted-foreground">{r.designation}</div>
                        )}
                      </td>
                      <td className="min-w-44">
                        <Link
                          href={`/clients/${r.client_id}`}
                          target="_blank"
                          className="text-primary hover:underline"
                        >
                          {r.client_name}
                        </Link>
                        {r.state && (
                          <div className="text-[11px] text-muted-foreground">{r.state}</div>
                        )}
                      </td>
                      <td>{r.ccat || <span className="text-muted-foreground/50">—</span>}</td>
                      <td className="text-right tabular">
                        {r.csr_spent ? (
                          fmtNumber(Math.round(Number(r.csr_spent)))
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td>{r.industry || <span className="text-muted-foreground/50">—</span>}</td>
                      <td>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            background: `${LINE_DOT[r.sl] ?? '#98a2b3'}1f`,
                            color: LINE_DOT[r.sl] ?? '#475467',
                          }}
                        >
                          {r.sl}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        {r.phone}
                        {r.email && (
                          <div className="text-[11px] text-muted-foreground">{r.email}</div>
                        )}
                      </td>
                      <td>{r.loc || <span className="text-muted-foreground/50">—</span>}</td>
                      <td className="text-right tabular">
                        {r.dist && Number(r.dist) > 0 ? (
                          `${r.dist} km`
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td>{r.ss || <span className="text-muted-foreground/50">—</span>}</td>
                      <td className="min-w-36">
                        <CsChip cs={r.cs} />
                        {r.n_calls > 0 && (
                          <div>
                            <button
                              type="button"
                              className="text-[11px] text-muted-foreground hover:underline"
                              onClick={() => setCalls(r)}
                            >
                              {r.n_calls} change{r.n_calls === 1 ? '' : 's'}
                            </button>
                          </div>
                        )}
                        <div>
                          <button
                            type="button"
                            className="text-[11px] text-cyan-700 hover:underline"
                            onClick={() => setCsFor(r)}
                          >
                            ✎ Update
                          </button>
                        </div>
                      </td>
                      <td className="text-right tabular">
                        {num(r.n_com, () => setAct({ id: r.id, tab: 'comment' }))}
                      </td>
                      <td className="whitespace-nowrap">
                        {r.n_task > 0 ? (
                          <button
                            type="button"
                            className="inline-flex gap-1"
                            title="open · in progress · closed"
                            onClick={() => setAct({ id: r.id, tab: 'task' })}
                          >
                            <span className="rounded-full bg-amber-50 px-1.5 text-[11px] font-bold text-amber-700">
                              {r.t_open}
                            </span>
                            <span className="rounded-full bg-blue-50 px-1.5 text-[11px] font-bold text-blue-700">
                              {r.t_inprog}
                            </span>
                            <span className="rounded-full bg-emerald-50 px-1.5 text-[11px] font-bold text-emerald-700">
                              {r.t_closed}
                            </span>
                          </button>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td className="text-right tabular">
                        {num(r.n_mail, () => setAct({ id: r.id, tab: 'emails' }))}
                      </td>
                      <td className="text-right tabular">
                        {num(r.n_meet, () => setAct({ id: r.id, tab: 'task' }))}
                      </td>
                      <td className="whitespace-nowrap">
                        {ist(r.last_activity) || (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {d.pages > 1 && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-muted-foreground">
                <span>
                  Showing {fmtNumber((d.page - 1) * d.pageSize + 1)}–
                  {fmtNumber((d.page - 1) * d.pageSize + d.rows.length)} of {fmtNumber(d.total)}
                </span>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={d.page <= 1}
                    onClick={() => set({ page: d.page - 1 })}
                  >
                    ‹ Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={d.page >= d.pages}
                    onClick={() => set({ page: d.page + 1 })}
                  >
                    Next ›
                  </Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* 🔔 Call back */}
      {cb && d && (
        <Dialog open onOpenChange={o => !o && setCb(false)}>
          <DialogContent className="sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>🔔 Call back</DialogTitle>
              <DialogDescription>
                {Object.entries(d.callback.counts)
                  .map(([k, n]) => `${CS_LABEL[k]} ${n}`)
                  .join(' · ')}{' '}
                · {d.wide ? 'SPOCs you added' : 'your SPOCs'}, waiting longest first
                {cbTotal > d.callback.rows.length ? ` · first ${d.callback.rows.length} shown` : ''}
              </DialogDescription>
            </DialogHeader>
            <div className="crm-box crm-scroll max-h-[60vh]">
              <table className="crm-sheet">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="w-8">#</th>
                    <th>SPOC</th>
                    <th>Client</th>
                    <th>Mobile</th>
                    <th>SPOC location</th>
                    <th>Approx distance</th>
                    <th>Call status</th>
                    <th>Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  {d.callback.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="text-muted-foreground">{i + 1}</td>
                      <td>
                        <b>{r.name || '(no name)'}</b>
                        {r.designation && (
                          <div className="text-[11px] text-muted-foreground">{r.designation}</div>
                        )}
                      </td>
                      <td>
                        <Link
                          href={`/clients/${r.client_id}`}
                          target="_blank"
                          className="text-primary hover:underline"
                        >
                          {r.client_name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">
                        {r.phone ? (
                          <a
                            href={`tel:${r.phone.replace(/[^0-9+]/g, '')}`}
                            className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700"
                          >
                            📞 {r.phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{r.loc || '—'}</td>
                      <td>{r.dist && Number(r.dist) > 0 ? `${r.dist} km` : '—'}</td>
                      <td>
                        <CsChip cs={r.cs} />
                        <div>
                          <button
                            type="button"
                            className="text-[11px] text-cyan-700 hover:underline"
                            onClick={() => setCsFor(r)}
                          >
                            ✎ Update
                          </button>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">{ist(r.last_activity) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* ✎ Update call status — the same after-the-call form as Call Priority */}
      {csFor && (
        <Dialog open onOpenChange={o => !o && setCsFor(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Update call status</DialogTitle>
              <DialogDescription>
                {csFor.name || '(no name)'} · {csFor.client_name} · now:{' '}
                {CS_LABEL[csFor.cs] ?? 'not set'}
              </DialogDescription>
            </DialogHeader>
            <LogCallForm
              spocId={csFor.id}
              salesStatusId={csFor.ss_id}
              onSaved={() => {
                setCsFor(null);
                refresh();
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {calls && (
        <Dialog open onOpenChange={o => !o && setCalls(null)}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Call status changes</DialogTitle>
              <DialogDescription>
                {calls.name} · {calls.client_name}
              </DialogDescription>
            </DialogHeader>
            <CallHistory spocId={calls.id} />
          </DialogContent>
        </Dialog>
      )}

      {act && <SpocActivityDialog spocId={act.id} initial={act.tab} onClose={() => setAct(null)} />}
      {hist && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
      {clients && (
        <ClientsDialog
          params={params}
          mode={clients}
          onClose={() => setClients(null)}
          onClient={c2 => setHist(c2)}
          onSpocs={id => {
            setClients(null);
            go({ client: id });
          }}
        />
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <SpocActivityPage />
    </RequirePermission>
  );
}
