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
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Count, PickPill, StripTab } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { FULLSCREEN_DIALOG } from '@/components/ui/dialog';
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
  { value: 'fresh', label: 'Never Contacted' },
  { value: 's0', label: 'First Contact' },
  { value: 's1', label: 'Follow-up 1' },
  { value: 's2', label: 'Follow-up 2' },
  { value: 's3', label: 'Follow-up 3' },
  { value: 's4', label: 'Follow-up 4' },
  { value: 's5', label: 'Follow-up 5' },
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
export type Which = 'clients' | 'done' | 'notdone';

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
  // CASPA always has a stage selected and shows its SPOC table — default to Never Contacted so the
  // table is there on open, never a blank pane.
  const effective = active || 'fresh';

  return (
    <PaneShell
      inline={inline}
      bare
      onClose={onClose}
      className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}
      title={<>📧 Mail Status</>}
      description={
        <>
          For the SPOCs behind the current filters that have an email. A stage chip shows those
          SPOCs in the list; a coverage figure lists its clients.
        </>
      }
    >
      {q.isError && <p className="text-sm text-destructive">Could not load.</p>}

      {/* the hub shows the coverage beside its tabs; the stand-alone pop-up has no tabs, so here */}
      {!inline && (
        <div className="flex border-b">
          <CoverageTabs
            params={params}
            active={which}
            onPick={w => setWhich(x => (x === w ? null : w))}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {MAIL_STAGES.map(s => (
          <PickPill
            key={s.value}
            on={effective === s.value && !which}
            onClick={() => {
              setWhich(null);
              onStage(s.value);
            }}
            title={
              s.value === 'fresh'
                ? 'SPOCs never put in an email campaign'
                : `SPOCs who received ${s.label} (or a later mail)`
            }
            count={{ n: q.data?.stages[s.value] ?? (q.data ? 0 : undefined), failed: q.isError }}
          >
            {s.label}
          </PickPill>
        ))}
      </div>

      {which ? (
        <CoverageClients key={which} params={params} which={which} />
      ) : (
        <StageSpocs params={params} stage={effective} />
      )}
    </PaneShell>
  );
}

/** CASPA's four coverage tabs at the right of the tab strip; the client counts open their list */
export function CoverageTabs({
  params,
  active,
  onPick,
}: {
  params: object;
  active: Which | null;
  onPick: (w: Which) => void;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'mail-status', params],
    queryFn: () => api.get<MailStatusData>('/spocs/mail-status', params),
  });
  const c = q.data?.coverage;
  const tab = (w: Which, label: string, n?: number, tone?: 'good' | 'bad') => (
    <StripTab small on={active === w} onClick={() => onPick(w)} title={`List the ${label}`}>
      {label} <Count n={n} tone={tone} failed={q.isError} />
    </StripTab>
  );
  return (
    <span className="ml-auto flex flex-wrap items-end border-l pl-2">
      {tab('clients', 'Total Clients', c?.totalClients)}
      <span className="inline-flex items-center gap-1.5 border-b-[3px] border-transparent px-2.5 py-2 text-xs font-semibold">
        Total SPOCs <Count n={c?.totalSpocs} failed={q.isError} />
      </span>
      {tab('done', 'Done Clients', c?.doneClients, 'good')}
      {tab('notdone', 'Not Done Clients', c?.notDoneClients, 'bad')}
    </span>
  );
}

const STAGE_HEADS = [
  '#',
  'Client',
  'Group',
  'Industry',
  'CSR Spent Category',
  'Authorised Category',
  'IT Expenses',
  'Client Location',
  'CSR Spent',
  'SPOC Name',
  'Designation',
  'SPOC By',
  'SPOC Location',
  'Email',
  'Mobile',
];

function StageSpocs({ params, stage }: { params: object; stage: string }) {
  const q = useInfiniteQuery({
    queryKey: ['spocs', 'mail-status', 'spocs', stage, params],
    queryFn: ({ pageParam }) =>
      api.page<Spoc>('/spocs', { ...params, mailStage: stage, page: pageParam, limit: 100 }),
    initialPageParam: 1,
    getNextPageParam: (last, all) =>
      all.length * 100 < last.meta.total ? all.length + 1 : undefined,
  });
  const [find, setFind] = useState('');
  const loaded = useMemo(() => q.data?.pages.flatMap(p => p.data) ?? [], [q.data]);
  const rows = useMemo(() => {
    const n = find.trim().toLowerCase();
    if (!n) return loaded;
    return loaded.filter(r =>
      `${r.firstName} ${r.lastName ?? ''} ${r.client?.name ?? ''} ${r.email ?? ''}`
        .toLowerCase()
        .includes(n)
    );
  }, [loaded, find]);
  const total = q.data?.pages[0]?.meta.total ?? 0;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {mailStageLabel(stage)}: showing {fmtNumber(rows.length)} of{' '}
        {q.isLoading ? '…' : fmtNumber(total)} SPOCs
        <Input
          value={find}
          onChange={e => setFind(e.target.value)}
          placeholder="Find in the rows shown…"
          className="ml-auto h-8 w-56"
        />
      </div>
      <div className="crm-box">
        <div className="crm-scroll">
          <table className="crm-sheet">
            <thead>
              <tr>
                {STAGE_HEADS.map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(q.isLoading || q.isError || !rows.length) && (
                <tr>
                  <td
                    colSpan={STAGE_HEADS.length}
                    className={cn(
                      'py-6 text-center',
                      q.isError ? 'text-destructive' : 'text-muted-foreground'
                    )}
                  >
                    {q.isLoading
                      ? 'Loading…'
                      : q.isError
                        ? 'Could not load SPOCs.'
                        : find
                          ? 'Nothing matches in the rows shown'
                          : 'No SPOCs in this stage'}
                  </td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="min-w-48">
                    <Link
                      href={`/clients/${r.client.id}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {r.client.name}
                    </Link>
                  </td>
                  <td>{r.client.company?.groupName || '—'}</td>
                  <td>{r.client.company?.industry?.label ?? '—'}</td>
                  <td>{r.client.company?.category?.label ?? '—'}</td>
                  <td className="whitespace-nowrap">
                    {moneyCell(r.client.csr?.authorisedCategory)}
                  </td>
                  <td className="whitespace-nowrap">{moneyCell(r.client.csr?.itExpenses)}</td>
                  <td>{r.client.locations?.[0]?.state ?? '—'}</td>
                  <td className="whitespace-nowrap">{crore(r.client.csr?.latestSpentRs)}</td>
                  <td className="min-w-40">
                    <Link href={`/spocs/${r.id}`} className="font-semibold hover:underline">
                      {r.firstName} {r.lastName ?? ''}
                    </Link>
                  </td>
                  <td className="min-w-40">{r.designation ?? '—'}</td>
                  <td className="whitespace-nowrap">
                    {[r.handler?.firstName, r.handler?.lastName].filter(Boolean).join(' ') || '—'}
                  </td>
                  <td>{[r.city, r.state].filter(Boolean).join(', ') || '—'}</td>
                  <td>{r.email ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.phone ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {q.hasNextPage && (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          disabled={q.isFetchingNextPage}
          onClick={() => void q.fetchNextPage()}
        >
          {q.isFetchingNextPage
            ? 'Loading…'
            : `Load ${fmtNumber(Math.min(100, total - loaded.length))} more`}
        </Button>
      )}
    </section>
  );
}

export function CoverageClients({ params, which }: { params: object; which: Which }) {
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
