// File: ProgramsBoard.tsx
// Path: src/features/programmes/ProgramsBoard.tsx
//
// CASPA 🎯 Programs (coverageModalOverlay, "Skilling / Placement by Client"): every client with or without Skilling
// Programs / Placement Execution, a client's programmes one per line, and the download (one row per programme).
// One component: the /programs page and the dashboard's full-screen pop-up both render it. The address carries the
// dashboard's filters, so "Having" and "Not having" are the dashboard's own Has / No chips.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDebounce } from 'use-debounce';
import { Count, StripTab } from '@/components/caspa/kit';
import { LoadMore } from '@/components/caspa/ListPopup';
import { PageTitle } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePermissions } from '@/features/auth/usePermissions';
import { ClientProgrammesDialog } from '@/features/programmes/Programmes';
import { SliceChip, useDashboardSlice } from '@/features/workspace/dashboardSlice';
import { coverageParams } from '@/features/workspace/params';
import { clientsApi } from '@/lib/api/endpoints';
import { fmtInr, fmtNumber } from '@/lib/format';
import type { ListParams } from '@/types/api';
import type { ProgrammeClient, ProgrammeEntry, ProgrammeKey } from '@/types/programmes';

type State = 'has' | 'no';
const KEYS: [ProgrammeKey, string][] = [
  ['skilling', 'Skilling Programs'],
  ['placement', 'Placement Execution'],
];
const STATES: [State, string][] = [
  ['has', 'Having data'],
  ['no', 'Not having data'],
];
const money = (v: string) => (Number.isNaN(Number(v)) ? v : fmtInr(Number(v)));

/** CASPA coverageEntriesHtml: "Name — FY … · Budget … · … beneficiaries" */
function EntryLine({ e, kind }: { e: ProgrammeEntry; kind: ProgrammeKey }) {
  const skilling = kind === 'skilling';
  const bits = skilling
    ? [
        e.fy && `FY ${e.fy.replace(/^FY\s*/i, '')}`,
        e.budget && `Budget ${money(e.budget)}`,
        // often a sentence ("Not publicly disclosed") rather than a number
        e.beneficiaries &&
          (/^[\d,.+ ]+$/.test(e.beneficiaries)
            ? `${e.beneficiaries} beneficiaries`
            : `Beneficiaries: ${e.beneficiaries}`),
      ]
    : [e.location, e.experience && `Exp ${e.experience}`];
  const extra = bits.filter(Boolean).join(' · ');
  return (
    <div>
      <b className="font-semibold">
        {skilling ? e.program || e.dev_sector || '(no name)' : e.job_title || '(no title)'}
      </b>
      {extra && <span className="text-muted-foreground"> · {extra}</span>}
    </div>
  );
}

export function ProgramsBoard() {
  const { can, isSuperAdmin } = usePermissions();
  const { u, set, owner, spocParams, filters, clearFilters } = useDashboardSlice();
  // the report's own two switches share the address key the other reports group by: "placement-no"
  const [k, st] = u.group.split('-');
  const kind: ProgrammeKey = k === 'placement' ? 'placement' : 'skilling';
  const state: State = st === 'no' ? 'no' : 'has';
  const [text, setText] = useState(u.cq);
  const [find] = useDebounce(text.trim(), 350);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<ProgrammeClient | null>(null);

  const params = useMemo<ListParams>(() => {
    // the Has / No programme chips are what this list splits by, so they do not narrow it (as in CASPA)
    const { prog: _p, ...rest } = spocParams;
    void _p;
    return { ...coverageParams(rest, owner), key: kind, state, find: find || undefined };
  }, [spocParams, owner, kind, state, find]);
  const q = useInfiniteQuery({
    queryKey: ['programme-clients', params],
    queryFn: ({ pageParam }) => clientsApi.programmeClients({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.reduce((n, p) => n + p.clients.length, 0) < last.counts[state] && last.clients.length
        ? pages.length + 1
        : undefined,
    placeholderData: keepPreviousData,
  });
  const counts = q.data?.pages[0]?.counts;
  const rows = q.isPlaceholderData ? [] : (q.data?.pages.flatMap(p => p.clients) ?? []);
  const total = counts?.[state] ?? 0;
  const loading = q.isLoading || q.isPlaceholderData;
  const has = state === 'has';
  const unit = kind === 'skilling' ? 'Programs' : 'Roles';
  const go = (nextKind: ProgrammeKey, nextState: State) =>
    set({ group: `${nextKind}-${nextState}` });

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <PageTitle hint="Clients with and without SPOCs">Skilling / Placement by Client</PageTitle>
        <SliceChip n={filters} onClear={clearFilters} />
      </div>
      <p className="text-[13px] text-muted-foreground">
        Includes clients with and without SPOCs · the dashboard&apos;s filters apply
      </p>
      <div className="flex flex-wrap items-center border-b">
        {KEYS.map(([v, label]) => (
          <StripTab key={v} on={kind === v} onClick={() => go(v, state)}>
            {label}
          </StripTab>
        ))}
        <span aria-hidden className="mx-3 h-5 w-px bg-border" />
        {STATES.map(([v, label]) => (
          <StripTab key={v} on={state === v} onClick={() => go(kind, v)}>
            {label}
            <Count n={q.isPlaceholderData ? undefined : counts?.[v]} failed={q.isError} />
          </StripTab>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Search by client name or ID…"
          aria-label="Search by client name or ID"
          className="w-80"
        />
        <span className="text-[13px] text-muted-foreground">
          {counts && !loading && `${fmtNumber(total)} client${total === 1 ? '' : 's'}`}
        </span>
        {(isSuperAdmin || can('clients.assign')) && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={busy || loading || !total}
            title="Download this list as CSV (one row per program)"
            onClick={async () => {
              setBusy(true);
              try {
                await clientsApi.exportProgrammeClients(params);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : 'Download failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            📥 {busy ? 'Preparing…' : 'Download'}
          </Button>
        )}
      </div>

      {q.isError ? (
        <p className="py-10 text-center text-sm text-destructive">
          Could not load clients.{' '}
          <button type="button" className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </p>
      ) : loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading clients…</p>
      ) : !rows.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No clients match</p>
      ) : (
        <div className="crm-box crm-scroll max-h-[calc(100vh-260px)]">
          <table className="crm-sheet">
            <thead>
              <tr>
                <th>Client ID</th>
                <th>Client Name</th>
                <th>Industry</th>
                <th>Category</th>
                <th>SPOCs</th>
                <th>State</th>
                {has && <th>{unit}</th>}
                {has && (
                  <th>
                    {unit}{' '}
                    {kind === 'skilling'
                      ? '(FY · Budget · Beneficiaries)'
                      : '(Location · Experience)'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td className="tabular">{r.caspaId ?? '-'}</td>
                  <td className="min-w-48">
                    <Link
                      href={`/clients/${r.id}`}
                      target="_blank"
                      className="font-medium text-primary hover:underline"
                    >
                      {r.name}
                    </Link>
                  </td>
                  <td>{r.industry ?? '-'}</td>
                  <td>{r.category ?? 'N/A'}</td>
                  <td className="whitespace-nowrap tabular">
                    {r.spocs ? (
                      fmtNumber(r.spocs)
                    ) : (
                      <span className="text-muted-foreground">No SPOC</span>
                    )}
                  </td>
                  <td>{r.state ?? '-'}</td>
                  {has && (
                    <td>
                      <button
                        type="button"
                        className="rounded-full bg-violet-600/10 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-violet-700 hover:bg-violet-600/20 dark:text-violet-300"
                        onClick={() => setOpen(r)}
                      >
                        {fmtNumber(r.entryCount)} ›
                      </button>
                    </td>
                  )}
                  {has && (
                    <td className="min-w-96 text-[13px]">
                      {r.entries.map((e, i) => (
                        <EntryLine key={i} e={e} kind={kind} />
                      ))}
                      {r.entryCount > r.entries.length && (
                        <button
                          type="button"
                          className="text-primary hover:underline"
                          onClick={() => setOpen(r)}
                        >
                          + {fmtNumber(r.entryCount - r.entries.length)} more ›
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <LoadMore
            left={total - rows.length}
            busy={q.isFetchingNextPage}
            onClick={() => void q.fetchNextPage()}
          />
        </div>
      )}
      {open && (
        <ClientProgrammesDialog
          clientId={open.id}
          name={open.name}
          initial={kind}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
