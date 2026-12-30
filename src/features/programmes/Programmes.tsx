// File: Programmes.tsx
// Path: src/features/programmes/Programmes.tsx
//
// CASPA view_spoc_csr_dashboard.php, two pop-ups:
//  - programsModalOverlay (client_programs): one client's Skilling Programs + Placement Execution
//    (the list of every client with / without them is ProgramsBoard)
//  - csrListOverlay: the clients behind the CSR Spent total — Client, Assigned Sales, CSR Spent,
//    FY; sortable, searchable, 📥 download

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { Count, StripTab } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/common/states';
import { clientsApi, spocsApi } from '@/lib/api/endpoints';
import { fmtInr, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  PLACEMENT_COLS,
  SKILLING_COLS,
  type CsrSpentClient,
  type ProgrammeEntry,
  type ProgrammeKey,
} from '@/types/programmes';

const LABEL: Record<ProgrammeKey, string> = {
  skilling: 'Skilling Programs',
  placement: 'Placement Execution',
};

function EntriesTable({ entries, kind }: { entries: ProgrammeEntry[]; kind: ProgrammeKey }) {
  const all = kind === 'skilling' ? SKILLING_COLS : PLACEMENT_COLS;
  // CASPA columns that hold something here, then any extra key the entries carry
  const known = new Set(all.map(([k]) => k));
  const extra = [...new Set(entries.flatMap(e => Object.keys(e)))].filter(k => !known.has(k));
  const cols = [...all, ...extra.map(k => [k, k.replace(/_/g, ' ')] as [string, string])].filter(
    ([k]) => entries.some(e => e[k])
  );
  if (!entries.length)
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No {LABEL[kind]} data for this client
      </p>
    );
  return (
    <div className="crm-box crm-scroll max-h-[calc(100vh-190px)]">
      <table className="crm-sheet">
        <thead className="sticky top-0 z-10">
          <tr>
            <th className="w-8">#</th>
            {cols.map(([k, l]) => (
              <th
                key={k}
                className={cn(k === 'budget' || k === 'beneficiaries' ? 'text-right' : '')}
              >
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <tr key={i}>
              <td className="text-muted-foreground tabular-nums">{i + 1}</td>
              {cols.map(([k]) => {
                const v = e[k] ?? '';
                if (k === 'budget' && v && !Number.isNaN(Number(v)))
                  return (
                    <td key={k} className="text-right whitespace-nowrap tabular-nums">
                      {fmtInr(Number(v))}
                    </td>
                  );
                if (k === 'sdg' && v)
                  return (
                    <td key={k} className="max-w-72">
                      <span className="flex flex-wrap gap-1">
                        {v.split(/,\s*(?=SDG)/i).map(t => (
                          <span
                            key={t}
                            className="rounded-full bg-teal-600/10 px-2 py-px text-[11px] text-teal-800 dark:text-teal-300"
                          >
                            {t.trim()}
                          </span>
                        ))}
                      </span>
                    </td>
                  );
                if (/^https?:\/\//.test(v))
                  return (
                    <td key={k} className="max-w-56 truncate">
                      <a
                        href={v}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline"
                      >
                        {v.replace(/^https?:\/\/(www\.)?/, '')}
                      </a>
                    </td>
                  );
                return (
                  <td
                    key={k}
                    className={cn(
                      'max-w-72',
                      k === 'beneficiaries' && 'text-right',
                      k === 'fy' && 'whitespace-nowrap'
                    )}
                  >
                    {v || '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PROGRAM_TABS: [ProgrammeKey, string][] = [
  ['skilling', LABEL.skilling],
  ['placement', LABEL.placement],
];
const useProgrammes = (clientId: string) =>
  useQuery({
    queryKey: ['client-programmes', clientId],
    queryFn: () => clientsApi.programmes(clientId),
  });

/** both tabs of one client: inline on the client page, or inside the pop-up */
export function ClientProgrammesPanel({
  clientId,
  initial = 'skilling',
}: {
  clientId: string;
  initial?: ProgrammeKey;
}) {
  const q = useProgrammes(clientId);
  const [tab, setTab] = useState<ProgrammeKey>(initial);
  if (q.isLoading)
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  if (q.isError)
    return (
      <p className="py-4 text-sm text-destructive">
        Could not load programs.{' '}
        <button type="button" className="underline" onClick={() => void q.refetch()}>
          Try again
        </button>
      </p>
    );
  const d = q.data!;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap border-b">
        {PROGRAM_TABS.map(([k, label]) => (
          <StripTab key={k} on={tab === k} onClick={() => setTab(k)}>
            {label}
            <Count n={d[k].length} />
          </StripTab>
        ))}
      </div>
      <EntriesTable entries={d[tab]} kind={tab} />
    </div>
  );
}

export function ClientProgrammesDialog({
  clientId,
  name,
  initial,
  onClose,
}: {
  clientId: string;
  name: string;
  initial?: ProgrammeKey;
  onClose: () => void;
}) {
  const d = useProgrammes(clientId).data;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            {d
              ? `${fmtNumber(d.skilling.length)} skilling program${d.skilling.length === 1 ? '' : 's'} · ${fmtNumber(d.placement.length)} placement role${d.placement.length === 1 ? '' : 's'}`
              : 'Loading…'}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <ClientProgrammesPanel clientId={clientId} {...(initial && { initial })} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

type CsrSort = 'name' | 'sales' | 'amount' | 'fy';

/** CASPA csrListOverlay: the clients behind the CSR Spent total of the current slice */
export function CsrSpentDialog({
  params,
  onClose,
}: {
  params: Record<string, string | number | boolean | undefined>;
  onClose: () => void;
}) {
  const q = useQuery({ queryKey: ['csr-spent', params], queryFn: () => spocsApi.csrSpent(params) });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ k: CsrSort; dir: 'asc' | 'desc' }>({
    k: 'amount',
    dir: 'desc',
  });
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const m = sort.dir === 'asc' ? 1 : -1;
    const val = (r: CsrSpentClient) =>
      sort.k === 'sales' ? r.sales.join(', ') : sort.k === 'name' ? r.name : r.fy;
    return (q.data?.clients ?? [])
      .filter(
        r =>
          !s ||
          r.name.toLowerCase().includes(s) ||
          r.sales.join(' ').toLowerCase().includes(s) ||
          String(r.caspaId ?? '').includes(s)
      )
      .sort((a, b) =>
        sort.k === 'amount' ? (a.amount - b.amount) * m : val(a).localeCompare(val(b)) * m
      );
  }, [q.data, search, sort]);
  const total = rows.reduce((n, r) => n + r.amount, 0);
  const th = (k: CsrSort, label: string, right?: boolean) => (
    <th
      className={cn(right && 'text-right')}
      aria-sort={sort.k === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        className="hover:text-foreground"
        onClick={() =>
          setSort(p => ({
            k,
            dir: p.k === k ? (p.dir === 'desc' ? 'asc' : 'desc') : k === 'amount' ? 'desc' : 'asc',
          }))
        }
      >
        {label}{' '}
        <span className="text-[10px] text-muted-foreground">
          {sort.k === k ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    </th>
  );
  const csv = () => {
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['Client ID', 'Client Name', 'Assigned Sales', 'CSR Spent', 'FY'],
      ...rows.map(r => [r.caspaId ?? '', r.name, r.sales.join(', '), r.amount, r.fy]),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([`﻿${lines.map(l => l.map(cell).join(',')).join('\n')}`], {
        type: 'text/csv;charset=utf-8',
      })
    );
    a.download = `CSR_Spent_clients_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const d = q.data;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>💰 CSR Spent by client</DialogTitle>
          <DialogDescription>
            {d
              ? `${fmtNumber(d.clients.length)} of ${fmtNumber(d.inView)} clients in this slice have a figure · ${d.fy === 'latest' ? 'latest FY per client' : `FY ${d.fy}`} · current filters`
              : 'The clients behind the current filters, with their CSR spent.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search client, sales, CASPA id…"
            className="w-64"
          />
          <span className="text-[13px] text-muted-foreground">
            {fmtNumber(rows.length)} clients · total {fmtInr(total)}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={!rows.length}
            onClick={csv}
          >
            <Download /> Download
          </Button>
        </div>
        <div className="crm-box crm-scroll max-h-[62vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-10">#</th>
                {th('name', 'Client')}
                {th('sales', 'Assigned Sales')}
                {th('amount', 'CSR Spent', true)}
                {th('fy', 'FY')}
              </tr>
            </thead>
            <tbody>
              {q.isLoading && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              )}
              {q.isError && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-destructive">
                    Could not load.
                  </td>
                </tr>
              )}
              {!q.isLoading && d && !rows.length && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    No clients.
                  </td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="max-w-80 truncate" title={r.name}>
                    <Link href={`/clients/${r.id}`} className="font-medium hover:underline">
                      {r.name}
                    </Link>
                  </td>
                  <td className="max-w-72 truncate" title={r.sales.join(', ')}>
                    {r.sales.join(', ') || '—'}
                  </td>
                  <td className="text-right font-semibold whitespace-nowrap tabular-nums">
                    {fmtInr(r.amount)}
                  </td>
                  <td className="whitespace-nowrap">{r.fy}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="font-semibold">
                  <td />
                  <td>Total</td>
                  <td />
                  <td className="text-right tabular-nums">{fmtInr(total)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
