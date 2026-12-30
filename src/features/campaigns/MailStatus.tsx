// File: MailStatus.tsx
// Path: src/features/campaigns/MailStatus.tsx
//
// CASPA's campaign screen, its read-only tabs (view_spoc_csr_dashboard.php mail_stages / camp_coverage):
//   Coverage     Total Clients · Total SPOCs · Done (no SPOC left never contacted) · Not Done
//   Mail Status  Never contacted · First Contact · Follow-up 1–5 — SPOCs who RECEIVED that mail
// Under the workspace's current filters; only SPOCs with a usable email count, as in CASPA.
// A stage chip narrows the workspace list (?mailStage=); a coverage figure lists its clients here.

'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Spoc } from '@/types/crm';
import { crore } from '@/features/workspace/columns';
import { PaneShell } from './PaneShell';

/** CASPA's money columns (authorised capital, IT expenses) hold a raw rupee figure as text;
 *  format those as ₹…Cr/L like CASPA, but leave band labels (">400 Cr <500 Cr") untouched. */
export function moneyCell(v: string | null | undefined): string {
  if (v == null || v === '') return '—';
  return /^\d+$/.test(String(v).trim()) ? crore(v) : v;
}

export const MAIL_STAGES = [
  { value: 'fresh', label: 'Never contacted' },
  { value: 's0', label: 'First Contact' },
  { value: 's1', label: 'Follow-up 1' },
  { value: 's2', label: 'Follow-up 2' },
  { value: 's3', label: 'Follow-up 3' },
  { value: 's4', label: 'Follow-up 4' },
  { value: 's5', label: 'Follow-up 5+' },
] as const;
export const mailStageLabel = (v: string) => MAIL_STAGES.find(s => s.value === v)?.label ?? v;

interface MailStatusData {
  stages: Record<string, number>;
  coverage: {
    totalClients: number;
    totalSpocs: number;
    freshSpocs: number;
    mailedSpocs: number;
    doneClients: number;
    notDoneClients: number;
  };
}
interface CoverageRow {
  id: string;
  name: string;
  caspaId: number | null;
  spocs: number;
  mailed: number;
  fresh: number;
}
type Which = 'clients' | 'done' | 'notdone';

export function MailStatusDialog({
  params,
  active,
  onStage,
  onClose,
  inline = false,
}: {
  /** the workspace's list params (every filter) */
  params: object;
  active: string;
  onStage: (stage: string) => void;
  onClose: () => void;
  /** inside the 📣 Campaigns hub instead of a dialog */
  inline?: boolean;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'mail-status', params],
    queryFn: () => api.get<MailStatusData>('/spocs/mail-status', params),
  });
  const [which, setWhich] = useState<Which | null>(null);
  const c = q.data?.coverage;
  // CASPA always has a stage selected and shows its SPOC table — default to Never Contacted so the
  // table is there on open, never a blank pane.
  const effective = active || 'fresh';

  const cov: { label: string; n?: number; sub?: string; which?: Which }[] = [
    { label: 'Total Clients', n: c?.totalClients, which: 'clients' },
    { label: 'Total SPOCs', n: c?.totalSpocs, sub: `${fmtNumber(c?.mailedSpocs ?? 0)} mailed` },
    { label: 'Done', n: c?.doneClients, sub: 'every SPOC mailed', which: 'done' },
    { label: 'Not Done', n: c?.notDoneClients, sub: 'SPOCs never contacted', which: 'notdone' },
  ];

  return (
    <PaneShell
      inline={inline}
      onClose={onClose}
      className="sm:max-w-4xl"
      title={<>📧 Mail Status</>}
      description={
        <>
          For the SPOCs behind the current filters that have an email. A stage chip shows those
          SPOCs in the list; a coverage figure lists its clients.
        </>
      }
    >
      {q.isError && <p className="text-sm text-destructive">Could not load.</p>}

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Coverage
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {cov.map(x => (
            <button
              key={x.label}
              type="button"
              disabled={!x.which}
              onClick={() => x.which && setWhich(w => (w === x.which ? null : x.which!))}
              data-active={!!x.which && which === x.which}
              className={cn(
                'flex flex-col items-start rounded-md border px-3 py-2 text-left',
                x.which && 'hover:bg-muted/60',
                'data-[active=true]:border-primary data-[active=true]:bg-primary/5'
              )}
            >
              <span className="text-xs text-muted-foreground">{x.label}</span>
              <span className="text-xl font-semibold tabular">
                {q.isLoading ? '…' : fmtNumber(x.n ?? 0)}
              </span>
              {x.sub && <span className="text-[11px] text-muted-foreground">{x.sub}</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Mail Status — received
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {MAIL_STAGES.map(s => (
            <button
              key={s.value}
              type="button"
              onClick={() => onStage(s.value)}
              data-active={effective === s.value}
              title={
                s.value === 'fresh'
                  ? 'SPOCs never put in an email campaign'
                  : `SPOCs who received ${s.label} (or a later mail)`
              }
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium hover:bg-muted/60',
                'data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground'
              )}
            >
              {s.label}
              <span className="tabular opacity-70">
                {q.isLoading ? '…' : fmtNumber(q.data?.stages[s.value] ?? 0)}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* The picked stage (Never Contacted by default) lists its SPOCs right here (CASPA): the table
          lives in the pane, it no longer bounces to the main roster. A coverage figure lists its
          clients below. */}
      <StageSpocs params={params} stage={effective} />
      {which && <CoverageClients params={params} which={which} />}
    </PaneShell>
  );
}

/** CASPA's four coverage counts beside the tabs, while a campaign is being made */
export function CoverageChips({ params }: { params: object }) {
  const q = useQuery({
    queryKey: ['spocs', 'mail-status', params],
    queryFn: () => api.get<MailStatusData>('/spocs/mail-status', params),
  });
  const c = q.data?.coverage;
  const chips: [string, number | undefined, string][] = [
    ['Total Clients', c?.totalClients, 'bg-muted'],
    ['Total SPOCs', c?.totalSpocs, 'bg-muted'],
    ['Done Clients', c?.doneClients, 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'],
    ['Not Done Clients', c?.notDoneClients, 'bg-destructive/10 text-destructive'],
  ];
  return (
    <span className="ml-auto flex flex-wrap items-center gap-4 text-xs font-semibold">
      {chips.map(([l, n, cls]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          {l}
          <span className={cn('rounded-full px-2 py-0.5 tabular', cls)}>
            {q.isError ? '—' : n === undefined ? '…' : fmtNumber(n)}
          </span>
        </span>
      ))}
    </span>
  );
}

function StageSpocs({ params, stage }: { params: object; stage: string }) {
  const q = useQuery({
    queryKey: ['spocs', 'mail-status', 'spocs', stage, params],
    queryFn: () => api.page<Spoc>('/spocs', { ...params, mailStage: stage, page: 1, limit: 100 }),
  });
  const [find, setFind] = useState('');
  const rows = useMemo(() => {
    const n = find.trim().toLowerCase();
    const data = q.data?.data ?? [];
    if (!n) return data;
    return data.filter(r =>
      `${r.firstName} ${r.lastName ?? ''} ${r.client?.name ?? ''} ${r.email ?? ''}`
        .toLowerCase()
        .includes(n)
    );
  }, [q.data, find]);
  const total = q.data?.meta?.total ?? rows.length;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {mailStageLabel(stage)} · {fmtNumber(total)} SPOCs
        </h3>
        <Input
          value={find}
          onChange={e => setFind(e.target.value)}
          placeholder="Find a SPOC…"
          className="ml-auto h-8 w-56"
        />
      </div>
      <div className="crm-box crm-scroll max-h-[45vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8">#</th>
              <th>Client</th>
              <th>Industry</th>
              <th>CSR Category</th>
              <th>Authorised Category</th>
              <th>IT Expenses</th>
              <th>Client Location</th>
              <th>SPOC Name</th>
              <th>Designation</th>
              <th>Email</th>
              <th>Mobile</th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr>
                <td colSpan={11} className="py-6 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {q.isError && (
              <tr>
                <td colSpan={11} className="py-6 text-center text-destructive">
                  Could not load SPOCs.
                </td>
              </tr>
            )}
            {!q.isLoading && !q.isError && !rows.length && (
              <tr>
                <td colSpan={11} className="py-6 text-center text-muted-foreground">
                  No SPOCs
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td>
                  <Link href={`/clients/${r.client.id}`} className="text-primary hover:underline">
                    {r.client.name}
                  </Link>
                </td>
                <td className="text-muted-foreground">{r.client.company?.industry?.label ?? '—'}</td>
                <td className="text-muted-foreground">{r.client.csr?.caspaCsrCategory ?? '—'}</td>
                <td className="tabular text-muted-foreground">{moneyCell(r.client.csr?.authorisedCategory)}</td>
                <td className="tabular text-muted-foreground">{moneyCell(r.client.csr?.itExpenses)}</td>
                <td className="text-muted-foreground">{r.client.locations?.[0]?.state ?? '—'}</td>
                <td>
                  <Link href={`/spocs/${r.id}`} className="font-medium hover:underline">
                    {r.firstName} {r.lastName ?? ''}
                  </Link>
                </td>
                <td className="text-muted-foreground">{r.designation ?? '—'}</td>
                <td className="text-muted-foreground">{r.email ?? '—'}</td>
                <td className="tabular text-muted-foreground">{r.phone ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > rows.length && (
        <p className="text-xs text-muted-foreground">
          Showing the first {fmtNumber(rows.length)} of {fmtNumber(total)} — narrow the dashboard
          filters to see fewer.
        </p>
      )}
    </section>
  );
}

function CoverageClients({ params, which }: { params: object; which: Which }) {
  const q = useQuery({
    queryKey: ['spocs', 'mail-status', 'clients', which, params],
    queryFn: () => api.get<CoverageRow[]>('/spocs/mail-status/clients', { ...params, which }),
  });
  const [find, setFind] = useState('');
  const [limit, setLimit] = useState(100);
  const rows = useMemo(() => {
    const n = find.trim().toLowerCase();
    return (q.data ?? []).filter(r => !n || r.name.toLowerCase().includes(n));
  }, [q.data, find]);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {which === 'done' ? 'Done clients' : which === 'notdone' ? 'Not Done clients' : 'Clients'}{' '}
          · {fmtNumber(rows.length)}
        </h3>
        <Input
          value={find}
          onChange={e => setFind(e.target.value)}
          placeholder="Find a client…"
          className="ml-auto h-8 w-56"
        />
      </div>
      <div className="crm-box crm-scroll max-h-[45vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8">#</th>
              <th>CASPA ID</th>
              <th>Client</th>
              <th className="text-right">SPOCs</th>
              <th className="text-right">Mailed</th>
              <th className="text-right">Never contacted</th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {!q.isLoading && !rows.length && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-muted-foreground">
                  No clients
                </td>
              </tr>
            )}
            {rows.slice(0, limit).map((r, i) => (
              <tr key={r.id}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td className="tabular text-muted-foreground">{r.caspaId ?? '—'}</td>
                <td>
                  <Link href={`/clients/${r.id}`} className="text-primary hover:underline">
                    {r.name}
                  </Link>
                </td>
                <td className="text-right tabular">{fmtNumber(r.spocs)}</td>
                <td className="text-right tabular">{fmtNumber(r.mailed)}</td>
                <td className="text-right tabular">{fmtNumber(r.fresh)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <Button size="sm" variant="outline" onClick={() => setLimit(l => l + 200)}>
          Show more ({fmtNumber(rows.length - limit)} left)
        </Button>
      )}
    </section>
  );
}
