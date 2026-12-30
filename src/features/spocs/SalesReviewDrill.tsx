// File: SalesReviewDrill.tsx
// Path: src/features/spocs/SalesReviewDrill.tsx
//
// The list behind a number of the Sales Report (CASPA spoc_details_taas / spoc_meeting_details_taas, "Details -
// name (n)"): SPOCs, meetings or clients, searched and read 100 at a time by the server.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { ListPopup, LoadMore } from '@/components/caspa/ListPopup';
import { Input } from '@/components/ui/input';
import { ClientHistoryDialog } from '@/features/journey/Journey';

import { salesReviewApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import type { DrillClient, DrillMeeting, DrillSpoc } from '@/types/salesReview';

export type Drill = { title: string; params: Record<string, string>; note?: string };

const NOUN = { spocs: 'SPOC', meetings: 'meeting', clients: 'client' };
const day = (s: string | null) =>
  s
    ? new Date(s).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

function ClientName({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/clients/${id}`} target="_blank" className="text-primary hover:underline">
      {name}
    </Link>
  );
}

function Rows({ heads, children }: { heads: string[]; children: React.ReactNode }) {
  return (
    <table className="crm-sheet">
      <thead className="sticky top-0 z-10">
        <tr>
          <th className="w-8">#</th>
          {heads.map(h => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

const SPOC_HEADS = [
  'SPOC',
  'Client',
  'Service Line',
  'Mobile / Email',
  'Sales Status',
  'Connected Call',
  'Last Worked',
  'Added By',
  'Counted For',
];
const MEETING_HEADS = [
  'Meeting Date',
  'Meeting',
  'Client',
  'SPOC',
  'Service Line',
  'Meeting Status',
  'Proposal Status',
  'Proposal ₹',
  'Created By',
];

export function SalesReviewDrill({ drill, onClose }: { drill: Drill; onClose: () => void }) {
  const [text, setText] = useState('');
  const [find] = useDebounce(text.trim(), 350);
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const q = useInfiniteQuery({
    queryKey: ['sales-review', 'drill', drill.params, find],
    queryFn: ({ pageParam }) =>
      salesReviewApi.drill({ ...drill.params, ...(find && { find }), page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last.rows.length && pages.reduce((n, p) => n + p.rows.length, 0) < pages[0]!.total
        ? pages.length + 1
        : undefined,
  });
  const first = q.data?.pages[0];
  const rows = q.data?.pages.flatMap(p => p.rows as unknown[]) ?? [];
  const total = first?.total ?? 0;
  return (
    <>
      <ListPopup
        title={`Details - ${drill.title}`}
        meta={
          <>
            {first
              ? `${fmtNumber(total)} ${NOUN[first.kind]}${total === 1 ? '' : 's'}${find ? ' found' : ''}`
              : 'Loading…'}
            {drill.note ? ` · ${drill.note}` : ''}
          </>
        }
        q={q}
        empty={!rows.length && (find ? 'Nothing matches your search' : 'Nothing here')}
        onClose={onClose}
        bar={
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Search this list…"
            aria-label="Search this list"
            className="w-80"
          />
        }
      >
        {first?.kind === 'clients' && (
          <Rows heads={['Client', 'TaaS SPOCs']}>
            {(rows as DrillClient[]).map((r, i) => (
              <tr key={r.client_id}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td>
                  <ClientName id={r.client_id} name={r.client} />
                </td>
                <td className="tabular">{fmtNumber(r.spocs)}</td>
              </tr>
            ))}
          </Rows>
        )}
        {first?.kind === 'meetings' && (
          <Rows heads={MEETING_HEADS}>
            {(rows as DrillMeeting[]).map((r, i) => (
              <tr key={r.id}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td className="whitespace-nowrap">{day(r.at)}</td>
                <td className="min-w-40">{r.title}</td>
                <td>
                  <ClientName id={r.client_id} name={r.client} />
                </td>
                <td>
                  {r.spoc}
                  {r.designation && (
                    <div className="text-[11px] text-muted-foreground">{r.designation}</div>
                  )}
                </td>
                <td>{r.sl || '-'}</td>
                <td>{r.meeting_status || '-'}</td>
                <td>{r.proposal_status || '-'}</td>
                <td className="tabular">
                  {r.amount ? fmtNumber(Math.round(Number(r.amount))) : '-'}
                </td>
                <td>{r.created_by}</td>
              </tr>
            ))}
          </Rows>
        )}
        {first?.kind === 'spocs' && (
          <Rows heads={SPOC_HEADS}>
            {(rows as DrillSpoc[]).map((r, i) => (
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
                  <ClientName id={r.client_id} name={r.client} />
                </td>
                <td>{r.sl || '-'}</td>
                <td className="whitespace-nowrap">
                  {r.phone || '-'}
                  {r.email && <div className="text-[11px] text-muted-foreground">{r.email}</div>}
                </td>
                <td>{r.sales_status || '-'}</td>
                <td className="whitespace-nowrap">
                  {r.connected ? `Yes · ${day(r.call_at)}` : r.connected === false ? 'No' : '-'}
                </td>
                <td className="whitespace-nowrap">{day(r.worked_at)}</td>
                <td>{r.added_by}</td>
                <td>{r.counted_for || '-'}</td>
              </tr>
            ))}
          </Rows>
        )}
        <LoadMore
          left={total - rows.length}
          busy={q.isFetchingNextPage}
          onClick={() => void q.fetchNextPage()}
        />
      </ListPopup>
      {hist && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
    </>
  );
}
