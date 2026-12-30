// File: SpocRows.tsx
// Path: src/features/spocs/SpocRows.tsx
//
// CASPA's SPOC table inside a pop-up (renderSpocTable + popupActCells): who, where and how to reach them,
// then Comments, Tasks and Email History, each opening its own list. Category Report and Client Summary use it.

'use client';

import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { ActivityCell } from '@/features/spocs/SpocActivity';
import { MailHistoryButton } from '@/features/workspace/CountCells';
import { spocsApi } from '@/lib/api/endpoints';
import type { SpocRow } from '@/types/clientReach';

const DASH = <span className="text-muted-foreground">-</span>;
const CHUNK = 100;

export function SpocRows({ rows, pincode }: { rows: SpocRow[]; pincode?: boolean }) {
  // comments, tasks and mails of the rows on screen, a moment after them (as on the dashboard)
  const chunks = Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) =>
    rows.slice(i * CHUNK, (i + 1) * CHUNK).map(r => r.id)
  );
  const extras = useQueries({
    queries: chunks.map(ids => ({
      queryKey: ['spocs', 'row-extras', ids],
      queryFn: () => spocsApi.rowExtras(ids),
      staleTime: 60_000,
    })),
  });
  const extraOf = (id: string) => extras.find(e => e.data?.[id])?.data?.[id];

  return (
    <table className="crm-sheet">
      <thead>
        <tr>
          <th>#</th>
          <th>Client Name</th>
          <th>Client Category</th>
          <th>Business Unit</th>
          <th>Service Line</th>
          <th>Name</th>
          <th>Designation</th>
          <th>Email</th>
          <th>Mobile</th>
          <th>LinkedIn</th>
          <th>State</th>
          {pincode && <th>Pincode</th>}
          <th className="text-right">Distance (km)</th>
          <th>Comments</th>
          <th>Tasks</th>
          <th>Email History</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => {
          const x = extraOf(s.id);
          return (
            <tr key={s.id}>
              <td className="tabular">{i + 1}</td>
              <td className="max-w-56 truncate" title={s.client.name}>
                <Link href={`/clients/${s.client.id}`} className="hover:underline">
                  {s.client.name}
                </Link>
              </td>
              <td className="whitespace-nowrap">{s.client.category ?? DASH}</td>
              <td>{s.bu}</td>
              <td className="whitespace-nowrap">{s.sl}</td>
              <td className="font-medium whitespace-nowrap">
                <Link href={`/spocs/${s.id}`} className="hover:underline">
                  {s.name}
                </Link>
              </td>
              <td className="max-w-56 truncate" title={s.designation ?? ''}>
                {s.designation || DASH}
              </td>
              <td>
                {s.email ? (
                  <a href={`mailto:${s.email}`} className="hover:underline">
                    {s.email}
                  </a>
                ) : (
                  DASH
                )}
              </td>
              <td className="whitespace-nowrap">{s.phone || DASH}</td>
              <td>
                {s.linkedin ? (
                  <a
                    href={/^https?:/i.test(s.linkedin) ? s.linkedin : `https://${s.linkedin}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    View
                  </a>
                ) : (
                  DASH
                )}
              </td>
              <td>{s.state || DASH}</td>
              {pincode && <td>{s.pincode || DASH}</td>}
              <td className="text-right tabular">{s.distanceKm ?? DASH}</td>
              <td>
                {x?.comments?.count ? (
                  <ActivityCell spocId={s.id} tab="comment">
                    <span className="text-primary">{x.comments.count} ›</span>
                  </ActivityCell>
                ) : x ? (
                  0
                ) : (
                  '…'
                )}
              </td>
              <td>
                {x?.openTasks ? (
                  <ActivityCell spocId={s.id} tab="task">
                    <span className="text-primary">{x.openTasks} ›</span>
                  </ActivityCell>
                ) : x ? (
                  0
                ) : (
                  '…'
                )}
              </td>
              <td>
                {x?.reach?.mails ? (
                  <MailHistoryButton spocId={s.id} spocName={s.name}>
                    {x.reach.mails} ›
                  </MailHistoryButton>
                ) : x ? (
                  0
                ) : (
                  '…'
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
