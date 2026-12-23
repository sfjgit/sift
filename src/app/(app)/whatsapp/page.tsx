'use client';
// CASPA "My Scheduled" (wa_ajax=queue): the WhatsApp sends I queued, and where each contact
// stands — queued (n8n has not sent it yet), sent, delivered, read, replied, failed.
// A super admin can look at anyone's.

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, MessageCircle } from 'lucide-react';
import { Segmented } from '@/components/ui/segmented';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { Spinner } from '@/components/common/states';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { usersApi, whatsappApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaQueueSend } from '@/types/whatsapp';

const STATE: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: 'Queued', tone: 'warning' },
  SENT: { label: 'Sent', tone: 'info' },
  DELIVERED: { label: 'Delivered', tone: 'primary' },
  OPENED: { label: 'Read', tone: 'violet' },
  CLICKED: { label: 'Read', tone: 'violet' },
  REPLIED: { label: 'Replied', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
  BOUNCED: { label: 'Failed', tone: 'danger' },
};
const stateOf = (s: string) => STATE[s] ?? { label: s, tone: 'neutral' as Tone };

const tally = (r: WaQueueSend['recipients']) => {
  const n = { queued: 0, sent: 0, delivered: 0, replied: 0, failed: 0 };
  for (const x of r) {
    if (x.status === 'PENDING') n.queued++;
    else if (x.status === 'FAILED' || x.status === 'BOUNCED') n.failed++;
    else {
      n.sent++;
      if (x.deliveredAt || ['DELIVERED', 'OPENED', 'CLICKED', 'REPLIED'].includes(x.status))
        n.delivered++;
      if (x.repliedAt || x.status === 'REPLIED') n.replied++;
    }
  }
  return n;
};

function MyWhatsApp() {
  const { isSuperAdmin } = usePermissions();
  const [days, setDays] = useState('7');
  const [userId, setUserId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const users = useQuery({
    queryKey: ['users', 'options', 'filter'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: isSuperAdmin,
  });
  const q = useQuery({
    queryKey: ['whatsapp', 'queue', days, userId],
    queryFn: () => whatsappApi.queue({ days: Number(days), ...(userId ? { userId } : {}) }),
    refetchInterval: 60_000,
  });
  const sends = q.data ?? [];
  const all = sends.flatMap(s => s.recipients);
  const t = tally(all);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle hint="Every WhatsApp you queued from the SPOC list, and where each contact stands. Queued = waiting for the sender (minutes).">
            My WhatsApp
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {fmtNumber(sends.length)} sends · {fmtNumber(all.length)} contacts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <Combobox
              value={userId}
              onChange={setUserId}
              options={(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) }))}
              placeholder="Everyone"
              clearable
              className="w-52"
            />
          )}
          <Segmented
            value={days}
            onChange={setDays}
            options={[
              { value: '1', label: 'Today' },
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: 'Last 30 days' },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Pill tone="warning">{fmtNumber(t.queued)} queued</Pill>
        <Pill tone="info">{fmtNumber(t.sent)} sent</Pill>
        <Pill tone="primary">{fmtNumber(t.delivered)} delivered</Pill>
        <Pill tone="success">{fmtNumber(t.replied)} replied</Pill>
        <Pill tone="danger">{fmtNumber(t.failed)} failed</Pill>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Spinner /> Loading…
        </p>
      ) : !sends.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          <MessageCircle className="mx-auto mb-2 size-6" />
          Nothing sent in this period. Send from the SPOC list: a row&apos;s menu → Send WhatsApp,
          or tick rows → WhatsApp selected.
        </p>
      ) : (
        <div className="crm-box crm-scroll max-h-[70vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col" className="w-8" />
                <th scope="col">Queued</th>
                <th scope="col">Message</th>
                {isSuperAdmin && <th scope="col">By</th>}
                <th scope="col" className="text-right">
                  Contacts
                </th>
                <th scope="col" className="text-right">
                  Queued
                </th>
                <th scope="col" className="text-right">
                  Sent
                </th>
                <th scope="col" className="text-right">
                  Delivered
                </th>
                <th scope="col" className="text-right">
                  Replied
                </th>
                <th scope="col" className="text-right">
                  Failed
                </th>
              </tr>
            </thead>
            <tbody>
              {sends.map(s => {
                const n = tally(s.recipients);
                const isOpen = open === s.id;
                return (
                  <Fragment key={s.id}>
                    <tr
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => setOpen(isOpen ? null : s.id)}
                    >
                      <td>
                        {isOpen ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronRight className="size-4" />
                        )}
                      </td>
                      <td className="whitespace-nowrap">{fmtDateTime(s.createdAt)}</td>
                      <td className="font-medium">{s.waProgramme?.name ?? s.name}</td>
                      {isSuperAdmin && (
                        <td className="text-muted-foreground">{fullName(s.createdBy)}</td>
                      )}
                      <td className="text-right tabular">{fmtNumber(s.recipients.length)}</td>
                      <td
                        className={cn(
                          'text-right tabular',
                          n.queued && 'font-semibold text-warning'
                        )}
                      >
                        {fmtNumber(n.queued)}
                      </td>
                      <td className="text-right tabular">{fmtNumber(n.sent)}</td>
                      <td className="text-right tabular">{fmtNumber(n.delivered)}</td>
                      <td
                        className={cn(
                          'text-right tabular',
                          n.replied && 'font-semibold text-success'
                        )}
                      >
                        {fmtNumber(n.replied)}
                      </td>
                      <td className={cn('text-right tabular', n.failed && 'text-destructive')}>
                        {fmtNumber(n.failed)}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td />
                        <td colSpan={isSuperAdmin ? 9 : 8} className="bg-muted/30 p-2">
                          <table className="crm-sheet w-full text-xs">
                            <thead>
                              <tr>
                                <th scope="col">Contact</th>
                                <th scope="col">Designation</th>
                                <th scope="col">Client</th>
                                <th scope="col">Mobile</th>
                                <th scope="col">Status</th>
                                <th scope="col">Sent</th>
                                <th scope="col">Delivered</th>
                                <th scope="col">Replied</th>
                              </tr>
                            </thead>
                            <tbody>
                              {s.recipients.map(r => {
                                const st = stateOf(r.status);
                                return (
                                  <tr key={r.id}>
                                    <td>
                                      <Link
                                        href={`/spocs/${r.spoc.id}`}
                                        className="hover:text-primary"
                                      >
                                        {fullName(r.spoc)}
                                      </Link>
                                    </td>
                                    <td className="text-muted-foreground">
                                      {r.spoc.designation ?? '—'}
                                    </td>
                                    <td>
                                      <Link
                                        href={`/clients/${r.spoc.client.id}`}
                                        className="hover:text-primary"
                                      >
                                        {r.spoc.client.name}
                                      </Link>
                                    </td>
                                    <td className="tabular">{r.phone ?? '—'}</td>
                                    <td>
                                      <Pill tone={st.tone}>{st.label}</Pill>
                                    </td>
                                    <td className="whitespace-nowrap">
                                      {r.sentAt ? fmtDateTime(r.sentAt) : '—'}
                                    </td>
                                    <td className="whitespace-nowrap">
                                      {r.deliveredAt ? fmtDateTime(r.deliveredAt) : '—'}
                                    </td>
                                    <td className="whitespace-nowrap">
                                      {r.repliedAt ? fmtDateTime(r.repliedAt) : '—'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <MyWhatsApp />
    </RequirePermission>
  );
}
