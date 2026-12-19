// File: AssignedReport.tsx
// Path: src/features/reports/AssignedReport.tsx
//
// CASPA 🧭 Assigned Report (view_spoc_csr_dashboard.php assigned_report / assigned_report_spocs):
// Sales Person × Client Category × Developer → Clients, SPOCs, With Email, With Mobile, With
// Email & Mobile. Three multi-selects (all by default), sortable headers, 25/50/100/All paging,
// a Total row that counts each client once, 📥 Export CSV. Every number opens the clients or
// SPOCs behind it (clients → a client's SPOCs, with ← Back). Same workspace filters as the roster.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MultiCombobox } from '@/components/pickers/MultiCombobox';
import { Spinner } from '@/components/common/states';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AssignedClient, AssignedKind, AssignedSpoc } from '@/types/assignedReport';

type Params = Record<string, string | number | boolean | undefined>;
const NO_SALES = '(No Sales Person)';
const NO_DEV = '(No Developer)';
type SortKey = 'sales' | 'cat' | 'dev' | 'clients' | 'spocs' | 'email' | 'mobile' | 'both';
interface Row {
  sid: string;
  cat: string;
  did: string;
  sales: string;
  dev: string;
  cids: string[];
  clients: number;
  spocs: number;
  email: number;
  mobile: number;
  both: number;
}

const csvDownload = (name: string, rows: (string | number | null)[][]) => {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([`﻿${rows.map(r => r.map(q).join(',')).join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
  );
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

type Drill =
  | { type: 'clients'; label: string; cids: string[] }
  | { type: 'spocs'; label: string; cids: string[]; kind: AssignedKind; back?: Drill };

export function AssignedReportDialog({ params, onClose }: { params: Params; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['assigned-report', params],
    queryFn: () => spocsApi.assignedReport(params),
  });
  const [sel, setSel] = useState<{ sid: string[]; cat: string[]; did: string[] }>({
    sid: [],
    cat: [],
    did: [],
  });
  const [sort, setSort] = useState<{ k: SortKey; dir: 'asc' | 'desc' }>({
    k: 'clients',
    dir: 'desc',
  });
  const [size, setSize] = useState(25);
  const [page, setPage] = useState(1);
  const [drill, setDrill] = useState<Drill | null>(null);

  const d = q.data;
  const name = (id: string, none: string) => (id === '0' ? none : (d?.names[id] ?? `#${id}`));
  const byId = useMemo(() => new Map((d?.clients ?? []).map(c => [c.id, c])), [d]);

  // every client under each of its sales people × developers (CASPA groups)
  const groups = useMemo(() => {
    const m = new Map<string, Row>();
    for (const c of d?.clients ?? []) {
      for (const sid of c.sales.length ? c.sales : ['0'])
        for (const did of c.devs.length ? c.devs : ['0']) {
          const k = `${sid}|${c.cat}|${did}`;
          let g = m.get(k);
          if (!g) {
            g = {
              sid,
              cat: c.cat,
              did,
              sales: name(sid, NO_SALES),
              dev: name(did, NO_DEV),
              cids: [],
              clients: 0,
              spocs: 0,
              email: 0,
              mobile: 0,
              both: 0,
            };
            m.set(k, g);
          }
          g.cids.push(c.id);
          g.clients++;
          g.spocs += c.spocs;
          g.email += c.email;
          g.mobile += c.mobile;
          g.both += c.both;
        }
    }
    return [...m.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  const opts = useMemo(() => {
    const u = <T,>(xs: T[]) => [...new Map(xs.map(x => [JSON.stringify(x), x])).values()];
    const srt = (a: { value: string; label: string }[]) =>
      a.sort((x, y) => x.label.localeCompare(y.label));
    return {
      sid: srt(u(groups.map(g => ({ value: g.sid, label: g.sales })))),
      cat: srt(u(groups.map(g => ({ value: g.cat, label: g.cat })))),
      did: srt(u(groups.map(g => ({ value: g.did, label: g.dev })))),
    };
  }, [groups]);

  const rows = useMemo(() => {
    const has = (k: 'sid' | 'cat' | 'did', v: string) => !sel[k].length || sel[k].includes(v);
    const m = sort.dir === 'asc' ? 1 : -1;
    return groups
      .filter(g => has('sid', g.sid) && has('cat', g.cat) && has('did', g.did))
      .sort((a, b) => {
        const x = a[sort.k];
        const y = b[sort.k];
        return (typeof x === 'string' ? x.localeCompare(String(y)) : x - (y as number)) * m;
      });
  }, [groups, sel, sort]);

  // Total: each client / SPOC once
  const total = useMemo(() => {
    const seen = new Set<string>();
    const t = { clients: 0, spocs: 0, email: 0, mobile: 0, both: 0, cids: [] as string[] };
    for (const r of rows)
      for (const cid of r.cids) {
        if (seen.has(cid)) continue;
        seen.add(cid);
        const c = byId.get(cid);
        if (!c) continue;
        t.clients++;
        t.spocs += c.spocs;
        t.email += c.email;
        t.mobile += c.mobile;
        t.both += c.both;
        t.cids.push(cid);
      }
    return t;
  }, [rows, byId]);

  const pages = size ? Math.max(1, Math.ceil(rows.length / size)) : 1;
  const cur = Math.min(page, pages);
  const shown = size ? rows.slice((cur - 1) * size, cur * size) : rows;
  const filtered = sel.sid.length + sel.cat.length + sel.did.length > 0;

  const num = (n: number, onClick: () => void, title: string) =>
    n > 0 ? (
      <button
        type="button"
        onClick={onClick}
        title={`${title} — click to view`}
        className="font-medium text-primary tabular-nums hover:underline"
      >
        {fmtNumber(n)}
      </button>
    ) : (
      <span className="text-muted-foreground">0</span>
    );
  const open = (r: { cids: string[] }, label: string, kind: AssignedKind | 'clients') =>
    setDrill(
      kind === 'clients'
        ? { type: 'clients', label, cids: r.cids }
        : { type: 'spocs', label, cids: r.cids, kind }
    );
  const th = (k: SortKey, label: string, title?: string) => (
    <th
      className={cn(['sales', 'cat', 'dev'].includes(k) ? '' : 'text-right')}
      title={title}
      aria-sort={sort.k === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        className="hover:text-foreground"
        onClick={() => {
          setSort(p => ({
            k,
            dir:
              p.k === k
                ? p.dir === 'asc'
                  ? 'desc'
                  : 'asc'
                : ['sales', 'cat', 'dev'].includes(k)
                  ? 'asc'
                  : 'desc',
          }));
          setPage(1);
        }}
      >
        {label}{' '}
        <span className="text-[10px] text-muted-foreground">
          {sort.k === k ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    </th>
  );

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="flex h-[95vh] flex-col sm:max-w-[96vw]">
        <DialogHeader>
          <DialogTitle>🧭 Assigned Report</DialogTitle>
          <DialogDescription>
            Sales Person × Client Category × Developer — current filters / search.
            {d?.devOnlyMe && ' Showing only your Developer rows.'}
          </DialogDescription>
        </DialogHeader>
        {q.isLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner />
          </div>
        ) : q.isError ? (
          <p className="text-sm text-destructive">Could not load the assigned report.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">
                {fmtNumber(rows.length)} rows · <b>{fmtNumber(total.clients)}</b> clients ·{' '}
                <b>{fmtNumber(total.spocs)}</b> SPOCs
              </span>
              {(['sid', 'cat', 'did'] as const).map(k => (
                <label key={k} className="flex items-center gap-1 text-xs text-muted-foreground">
                  {k === 'sid' ? 'Sales Person' : k === 'cat' ? 'Client Category' : 'Developer'}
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
                disabled={!rows.length}
                onClick={() =>
                  csvDownload('assigned_report.csv', [
                    [
                      'Sales Person',
                      'Client Category',
                      'Developer',
                      'Clients',
                      'SPOCs',
                      'With Email',
                      'With Mobile',
                      'With Email & Mobile',
                    ],
                    ...rows.map(r => [
                      r.sales,
                      r.cat,
                      r.dev,
                      r.clients,
                      r.spocs,
                      r.email,
                      r.mobile,
                      r.both,
                    ]),
                    [
                      'Total (each client once)',
                      '',
                      '',
                      total.clients,
                      total.spocs,
                      total.email,
                      total.mobile,
                      total.both,
                    ],
                  ])
                }
              >
                <Download /> Export CSV
              </Button>
            </div>
            <div className="crm-box crm-scroll min-h-0 flex-1">
              <table className="crm-sheet">
                <thead className="sticky top-0 z-10">
                  <tr>
                    {th('sales', 'Sales Person', "The client's Assigned Sales")}
                    {th('cat', 'Client Category')}
                    {th('dev', 'Developer', 'Who finds the SPOCs (CASPA assign_to)')}
                    {th('clients', 'Clients')}
                    {th('spocs', 'SPOCs')}
                    {th('email', 'With Email')}
                    {th('mobile', 'With Mobile')}
                    {th('both', 'With Email & Mobile')}
                  </tr>
                </thead>
                <tbody>
                  {!shown.length && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-muted-foreground">
                        No clients found matching your filters
                      </td>
                    </tr>
                  )}
                  {shown.map(r => {
                    const label = `${r.sales} · ${r.cat} · ${r.dev}`;
                    return (
                      <tr key={`${r.sid}|${r.cat}|${r.did}`}>
                        <td className={cn(r.sid === '0' && 'text-muted-foreground')}>{r.sales}</td>
                        <td>{r.cat}</td>
                        <td className={cn(r.did === '0' && 'text-muted-foreground')}>{r.dev}</td>
                        <td className="text-right">
                          {num(r.clients, () => open(r, label, 'clients'), `${r.clients} clients`)}
                        </td>
                        <td className="text-right">
                          {num(r.spocs, () => open(r, label, 'all'), `${r.spocs} SPOCs`)}
                        </td>
                        <td className="text-right">
                          {num(
                            r.email,
                            () => open(r, label, 'email'),
                            `${r.email} SPOCs with an email`
                          )}
                        </td>
                        <td className="text-right">
                          {num(
                            r.mobile,
                            () => open(r, label, 'mobile'),
                            `${r.mobile} SPOCs with a mobile`
                          )}
                        </td>
                        <td className="text-right">
                          {num(
                            r.both,
                            () => open(r, label, 'both'),
                            `${r.both} SPOCs with email and mobile`
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
                      {(['clients', 'spocs', 'email', 'mobile', 'both'] as const).map(k => (
                        <td key={k} className="text-right">
                          {num(
                            total[k],
                            () =>
                              open(
                                total,
                                `Total${filtered ? ' (filtered)' : ''}`,
                                k === 'clients' ? 'clients' : k === 'spocs' ? 'all' : k
                              ),
                            `${total[k]}`
                          )}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <span>
                Showing {rows.length ? (size ? (cur - 1) * size + 1 : 1) : 0} to{' '}
                {size ? Math.min(cur * size, rows.length) : rows.length} of {fmtNumber(rows.length)}{' '}
                rows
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
              <span className="ml-auto">
                A client with more than one sales person or developer is listed under each, so rows
                can add up to more than the Total.
              </span>
              <Button
                size="xs"
                variant="outline"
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
          </>
        )}
        {drill?.type === 'clients' && d && (
          <ClientsDrill
            label={drill.label}
            clients={drill.cids.map(id => byId.get(id)).filter((c): c is AssignedClient => !!c)}
            name={name}
            onSpocs={(c, kind) =>
              setDrill({ type: 'spocs', label: c.name, cids: [c.id], kind, back: drill })
            }
            onClose={() => setDrill(null)}
          />
        )}
        {drill?.type === 'spocs' && (
          <SpocsDrill
            params={params}
            label={drill.label}
            cids={drill.cids}
            kind={drill.kind}
            {...(drill.back && { onBack: () => setDrill(drill.back!) })}
            onClose={() => setDrill(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ClientsDrill({
  label,
  clients,
  name,
  onSpocs,
  onClose,
}: {
  label: string;
  clients: AssignedClient[];
  name: (id: string, none: string) => string;
  onSpocs: (c: AssignedClient, kind: AssignedKind) => void;
  onClose: () => void;
}) {
  const [s, setS] = useState('');
  const people = (ids: string[], none: string) =>
    ids.length ? ids.map(i => name(i, none)).join(', ') : none;
  const rows = clients
    .filter(
      c =>
        !s.trim() ||
        [
          c.name,
          String(c.caspaId ?? ''),
          c.cat,
          people(c.sales, NO_SALES),
          people(c.devs, NO_DEV),
        ].some(v => v.toLowerCase().includes(s.trim().toLowerCase()))
    )
    .sort((a, b) => b.spocs - a.spocs);
  const n = (c: AssignedClient, k: 'spocs' | 'email' | 'mobile' | 'both') =>
    c[k] > 0 ? (
      <button
        type="button"
        className="text-primary tabular-nums hover:underline"
        onClick={() => onSpocs(c, k === 'spocs' ? 'all' : k)}
      >
        {fmtNumber(c[k])}
      </button>
    ) : (
      '0'
    );
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Clients</DialogTitle>
          <DialogDescription>{label}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Input
            value={s}
            onChange={e => setS(e.target.value)}
            placeholder="Search in this list…"
            className="w-64"
          />
          <span className="text-[13px] text-muted-foreground">
            {fmtNumber(rows.length)} clients
          </span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() =>
              csvDownload('assigned_report_clients.csv', [
                [
                  'Client ID',
                  'Client Name',
                  'Client Category',
                  'Sales Person',
                  'Developer',
                  'SPOCs',
                  'With Email',
                  'With Mobile',
                  'With Email & Mobile',
                ],
                ...rows.map(c => [
                  c.caspaId ?? '',
                  c.name,
                  c.cat,
                  people(c.sales, NO_SALES),
                  people(c.devs, NO_DEV),
                  c.spocs,
                  c.email,
                  c.mobile,
                  c.both,
                ]),
              ])
            }
          >
            <Download /> Export CSV
          </Button>
        </div>
        <div className="crm-box crm-scroll max-h-[65vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Client ID</th>
                <th>Client Name</th>
                <th>Client Category</th>
                <th>Sales Person</th>
                <th>Developer</th>
                <th className="text-right">SPOCs</th>
                <th className="text-right">With Email</th>
                <th className="text-right">With Mobile</th>
                <th className="text-right">Email &amp; Mobile</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id}>
                  <td className="tabular-nums">{c.caspaId ?? '—'}</td>
                  <td className="max-w-72 truncate" title={c.name}>
                    <Link href={`/clients/${c.id}`} className="font-medium hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td>{c.cat}</td>
                  <td className="max-w-56 truncate">{people(c.sales, NO_SALES)}</td>
                  <td className="max-w-56 truncate">{people(c.devs, NO_DEV)}</td>
                  <td className="text-right">{n(c, 'spocs')}</td>
                  <td className="text-right">{n(c, 'email')}</td>
                  <td className="text-right">{n(c, 'mobile')}</td>
                  <td className="text-right">{n(c, 'both')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const KIND_LABEL: Record<AssignedKind, string> = {
  all: 'All SPOCs',
  email: 'SPOCs with email',
  mobile: 'SPOCs with mobile',
  both: 'SPOCs with email & mobile',
  dist: 'SPOCs with a distance',
};

function SpocsDrill({
  params,
  label,
  cids,
  kind,
  onBack,
  onClose,
}: {
  params: Params;
  label: string;
  cids: string[];
  kind: AssignedKind;
  onBack?: () => void;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['assigned-report-spocs', params, cids, kind],
    queryFn: () => spocsApi.assignedReportSpocs(params, cids.slice(0, 5000), kind),
  });
  const [s, setS] = useState('');
  const rows = (q.data?.rows ?? []).filter(
    (r: AssignedSpoc) =>
      !s.trim() ||
      [r.name, r.designation, r.email, r.phone, r.state, r.client.name].some(v =>
        v?.toLowerCase().includes(s.trim().toLowerCase())
      )
  );
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{KIND_LABEL[kind]}</DialogTitle>
          <DialogDescription>
            {label}
            {q.data?.truncated ? ' · first 10,000 only' : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          {onBack && (
            <Button size="sm" variant="ghost" onClick={onBack}>
              <ArrowLeft /> Back
            </Button>
          )}
          <Input
            value={s}
            onChange={e => setS(e.target.value)}
            placeholder="Search in this list…"
            className="w-64"
          />
          <span className="text-[13px] text-muted-foreground">
            {q.isLoading ? 'Loading…' : `${fmtNumber(rows.length)} SPOCs`}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={!rows.length}
            onClick={() =>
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
                ...rows.map(r => [
                  r.caspaId ?? '',
                  r.name,
                  r.designation,
                  r.email,
                  r.phone,
                  r.state,
                  r.distanceKm,
                  r.client.caspaId ?? '',
                  r.client.name,
                  r.client.cat,
                ]),
              ])
            }
          >
            <Download /> Export CSV
          </Button>
        </div>
        <div className="crm-box crm-scroll max-h-[65vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>SPOC ID</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>State</th>
                <th className="text-right">Distance</th>
                <th>Client</th>
                <th>Category</th>
              </tr>
            </thead>
            <tbody>
              {q.isLoading && (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              )}
              {rows.map(r => (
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
