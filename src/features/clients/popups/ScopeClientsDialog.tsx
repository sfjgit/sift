// File: ScopeClientsDialog.tsx
// Path: src/features/clients/popups/ScopeClientsDialog.tsx
//
// What the dashboard's client cards open, full screen as in CASPA (noSpocModalOverlay): "All Clients in
// Scope", "Clients with No SPOC", and sift's own Assigned / Unassigned. Under the dashboard's filters, so
// the list holds exactly what the card counted; searched and read 100 at a time on the server.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDebounce } from 'use-debounce';
import { ListPopup, LoadMore } from '@/components/caspa/ListPopup';
import { SegSwitch } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePermissions } from '@/features/auth/usePermissions';
import { ClientProgrammesDialog } from '@/features/programmes/Programmes';
import { coverageApi } from '@/lib/api/endpoints';
import { fmtInr, fmtNumber } from '@/lib/format';
import type { ListParams } from '@/types/api';
import type { ScopeClientList } from '@/types/meetings';

const DASH = <span className="text-muted-foreground">-</span>;
const PAGE = 100;
const TITLE: Record<ScopeClientList, string> = {
  all: 'All Clients in Scope',
  none: 'Clients with No SPOC',
  assigned: 'Assigned Clients',
  unassigned: 'Unassigned Clients',
};
const MEANS: Record<ScopeClientList, string> = {
  all: 'in scope (with or without a SPOC)',
  none: 'with zero SPOC records in this view',
  assigned: 'with a SPOC in this view and somebody assigned',
  unassigned: 'with a SPOC in this view and nobody assigned',
};

export function ScopeClientsDialog({
  initial,
  params,
  onClose,
}: {
  initial: ScopeClientList;
  /** the cards' own parameters (coverageParams) */
  params: ListParams;
  onClose: () => void;
}) {
  const { can } = usePermissions();
  const [list, setList] = useState(initial);
  const [text, setText] = useState('');
  const [find] = useDebounce(text.trim(), 300);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<{
    id: string;
    name: string;
    kind: 'skilling' | 'placement';
  } | null>(null);
  const ask: ListParams = { ...params, list, find: find || undefined };
  const q = useInfiniteQuery({
    queryKey: ['coverage', 'scope-clients', ask],
    queryFn: ({ pageParam }) => coverageApi.scopeClients({ ...ask, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.length * PAGE < last.total ? pages.length + 1 : undefined,
  });
  const rows = q.data?.pages.flatMap(p => p.rows) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  const people = list === 'assigned' || list === 'unassigned';
  const count = (n: number, c: { id: string; name: string }, kind: 'skilling' | 'placement') =>
    n ? (
      <button
        type="button"
        className="text-primary hover:underline"
        onClick={() => setProg({ id: c.id, name: c.name, kind })}
      >
        {n}
      </button>
    ) : (
      DASH
    );

  return (
    <>
      <ListPopup
        title={TITLE[list]}
        meta={q.data ? `${fmtNumber(total)} client${total === 1 ? '' : 's'} ${MEANS[list]}` : '…'}
        q={q}
        empty={
          !rows.length &&
          (find
            ? 'No clients match your search'
            : list === 'none'
              ? 'Every client in this view has a SPOC'
              : 'No clients')
        }
        onClose={onClose}
        bar={
          <>
            {people && (
              <SegSwitch
                title="Which clients"
                value={list}
                onChange={v => setList(v as ScopeClientList)}
                options={[
                  ['assigned', 'Assigned'],
                  ['unassigned', 'Unassigned'],
                ]}
              />
            )}
            <Input
              type="search"
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Search by client name or ID…"
              aria-label="Search clients"
              className="h-9 w-72"
            />
            <span className="text-[13px] text-muted-foreground">
              {rows.length > 0 && `Showing ${fmtNumber(rows.length)} of ${fmtNumber(total)}`}
            </span>
            {can('spocs.export') && (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                disabled={busy || !rows.length}
                title="Download this list as CSV"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await coverageApi.exportScopeClients(ask);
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
          </>
        }
      >
        <div className="crm-box overflow-x-auto">
          <table className="crm-sheet">
            <thead>
              <tr>
                <th>Client ID</th>
                <th>Client Name</th>
                {list === 'assigned' && <th>Assigned To</th>}
                <th>Industry</th>
                <th>State</th>
                <th>Client Category</th>
                <th className="text-right">CSR Spent</th>
                <th className="text-right">Skilling Programs</th>
                <th className="text-right">Placement Execution</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id}>
                  <td className="tabular">{c.caspaId ?? DASH}</td>
                  <td className="font-medium">
                    <Link href={`/clients/${c.id}`} className="hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  {list === 'assigned' && <td>{c.assignedTo.join(', ')}</td>}
                  <td>{c.industry ?? DASH}</td>
                  <td>{c.state ?? DASH}</td>
                  <td>{c.category ?? 'N/A'}</td>
                  <td className="text-right tabular" title={c.csrFy ? `FY ${c.csrFy}` : undefined}>
                    {c.csrSpentRs === null ? DASH : fmtInr(c.csrSpentRs)}
                  </td>
                  <td className="text-right tabular">{count(c.skilling, c, 'skilling')}</td>
                  <td className="text-right tabular">{count(c.placement, c, 'placement')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <LoadMore
          left={total - rows.length}
          busy={q.isFetchingNextPage}
          onClick={() => void q.fetchNextPage()}
        />
      </ListPopup>
      {prog && (
        <ClientProgrammesDialog
          clientId={prog.id}
          name={prog.name}
          initial={prog.kind}
          onClose={() => setProg(null)}
        />
      )}
    </>
  );
}
