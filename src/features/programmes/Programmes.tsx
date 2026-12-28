// File: Programmes.tsx
// Path: src/features/programmes/Programmes.tsx
//
// CASPA view_spoc_csr_dashboard.php, three pop-ups:
//  - programsModalOverlay (client_programs): one client's Skilling Programs + Placement Execution
//  - program_clients: every CSR-list client with / without Skilling or Placement, tab counts,
//    search, 📥 download one row per programme (admins)
//  - csrListOverlay: the clients behind the CSR Spent total — Client, Assigned Sales, CSR Spent,
//    FY; sortable, searchable, 📥 download

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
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
        No {LABEL[kind].toLowerCase()} on record.
      </p>
    );
  return (
    <div className="crm-box crm-scroll max-h-[60vh]">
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
                  <td key={k} className={cn('max-w-72', k === 'beneficiaries' && 'text-right')}>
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

/** both tabs of one client — inline on the client page, or inside the pop-up */
export function ClientProgrammesPanel({
  clientId,
  initial = 'skilling',
}: {
  clientId: string;
  initial?: ProgrammeKey;
}) {
  const q = useQuery({
    queryKey: ['client-programmes', clientId],
    queryFn: () => clientsApi.programmes(clientId),
  });
  const [tab, setTab] = useState<ProgrammeKey>(initial);
  if (q.isLoading)
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  if (q.isError)
    return <p className="py-4 text-sm text-destructive">Could not load the programmes.</p>;
  const d = q.data!;
  return (
    <div className="space-y-2">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'skilling', label: `🎓 Skilling Programs (${d.skilling.length})` },
          { value: 'placement', label: `💼 Placement Execution (${d.placement.length})` },
        ]}
      />
      <EntriesTable entries={tab === 'skilling' ? d.skilling : d.placement} kind={tab} />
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
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle>Programmes — {name}</DialogTitle>
          <DialogDescription>
            Skilling programmes and placement executions on record for this client.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <ClientProgrammesPanel clientId={clientId} {...(initial && { initial })} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** CASPA program_clients: who has / lacks Skilling or Placement */
export function ProgrammeClientsDialog({
  initialKey = 'skilling',
  canDownload,
  onClose,
}: {
  initialKey?: ProgrammeKey;
  canDownload: boolean;
  onClose: () => void;
}) {
  const [key, setKey] = useState<ProgrammeKey>(initialKey);
  const [state, setState] = useState<'has' | 'no' | 'all'>('has');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ id: string; name: string } | null>(null);
  const q = useQuery({
    queryKey: ['programme-clients', key, state],
    queryFn: () => clientsApi.programmeClients({ key, state }),
  });
  const s = search.trim().toLowerCase();
  const rows = (q.data?.clients ?? []).filter(
    r => !s || r.name.toLowerCase().includes(s) || String(r.caspaId ?? '').includes(s)
  );
  const c = q.data?.counts;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>🎯 Programmes coverage</DialogTitle>
          <DialogDescription>
            Every client on the CSR list, with or without {LABEL[key].toLowerCase()}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={key}
            onChange={setKey}
            options={[
              { value: 'skilling', label: '🎓 Skilling' },
              { value: 'placement', label: '💼 Placement' },
            ]}
          />
          <Segmented
            value={state}
            onChange={setState}
            options={[
              { value: 'has', label: `Having (${c ? fmtNumber(c.has) : '…'})` },
              { value: 'no', label: `Not having (${c ? fmtNumber(c.no) : '…'})` },
              { value: 'all', label: `All (${c ? fmtNumber(c.all) : '…'})` },
            ]}
          />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search client or CASPA id…"
            className="w-60"
          />
          <span className="text-[13px] text-muted-foreground">
            {fmtNumber(rows.length)} clients
          </span>
          {canDownload && (
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={busy || !rows.length}
              title="One row per programme / role"
              onClick={async () => {
                setBusy(true);
                try {
                  await clientsApi.exportProgrammeClients({
                    key,
                    state,
                    ...(s && { q: search.trim() }),
                  });
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : 'Download failed');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Download /> {busy ? 'Preparing…' : 'Download'}
            </Button>
          )}
        </div>
        <div className="crm-box crm-scroll max-h-[62vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-10">#</th>
                <th>CASPA id</th>
                <th>Client</th>
                <th>Industry</th>
                <th>Category</th>
                <th>State</th>
                <th className="text-right">SPOCs</th>
                <th className="text-right">{key === 'skilling' ? 'Programs' : 'Roles'}</th>
                <th>{key === 'skilling' ? 'Programs' : 'Roles'} (first 3)</th>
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
              {!q.isLoading && !rows.length && (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-muted-foreground">
                    No clients.
                  </td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="tabular-nums">{r.caspaId ?? '—'}</td>
                  <td className="max-w-64 truncate" title={r.name}>
                    <Link href={`/clients/${r.id}`} className="font-medium hover:underline">
                      {r.name}
                    </Link>
                  </td>
                  <td className="max-w-40 truncate">{r.industry ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.category ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.state ?? '—'}</td>
                  <td className="text-right tabular-nums">{fmtNumber(r.spocs)}</td>
                  <td className="text-right tabular-nums">
                    {r.entryCount ? (
                      <button
                        type="button"
                        className="font-medium text-primary hover:underline"
                        onClick={() => setOpen({ id: r.id, name: r.name })}
                      >
                        {fmtNumber(r.entryCount)}
                      </button>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </td>
                  <td
                    className="max-w-96 truncate text-[13px] text-muted-foreground"
                    title={r.preview.join(' · ')}
                  >
                    {r.preview.filter(Boolean).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {open && (
          <ClientProgrammesDialog
            clientId={open.id}
            name={open.name}
            initial={key}
            onClose={() => setOpen(null)}
          />
        )}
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
