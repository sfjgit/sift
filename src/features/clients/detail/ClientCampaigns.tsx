// File: ClientCampaigns.tsx
// Path: src/features/clients/detail/ClientCampaigns.tsx
//
// CASPA's "Client Campaigns" pop-up (client_campaigns) and "WhatsApp to a client" (client_wa):
// every email and WhatsApp campaign that reached a SPOC of this client — per campaign (SPOCs,
// messages, delivered / opened / replied / failed, sender, first and last send) and per SPOC
// (mails, WhatsApp, delivered / opened / replied, last send). A SPOC row opens its full history.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Segmented } from '@/components/ui/segmented';
import { Pill } from '@/components/common/badges';
import { MessageLogDialog } from '@/features/campaigns/MessageLog';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';

type View = 'campaigns' | 'spocs';
type Channel = 'ALL' | 'EMAIL' | 'WHATSAPP';
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '—');

export function ClientCampaigns({ clientId }: { clientId: string }) {
  const q = useQuery({ queryKey: ['client-campaigns', clientId], queryFn: () => spocsApi.clientCampaigns(clientId) });
  const [view, setView] = useState<View>('campaigns');
  const [channel, setChannel] = useState<Channel>('ALL');
  const [spoc, setSpoc] = useState<{ id: string; name: string; tab: 'EMAIL' | 'WHATSAPP' } | null>(null);
  const camps = (q.data?.campaigns ?? []).filter(c => channel === 'ALL' || c.channel === channel);
  const spocs = q.data?.spocs ?? [];

  if (q.isLoading) return <p className="text-xs text-muted-foreground">Loading campaigns…</p>;
  if (!q.data?.campaigns.length) return <p className="text-sm text-muted-foreground">No campaign has reached a SPOC of this client yet.</p>;

  const all = q.data.campaigns;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'campaigns', label: `Campaigns (${all.length})` },
            { value: 'spocs', label: `SPOCs reached (${spocs.length})` },
          ]}
        />
        {view === 'campaigns' && (
          <Segmented
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'EMAIL', label: `✉ Email (${all.filter(c => c.channel === 'EMAIL').length})` },
              { value: 'WHATSAPP', label: `💬 WhatsApp (${all.filter(c => c.channel === 'WHATSAPP').length})` },
            ]}
          />
        )}
      </div>

      {view === 'campaigns' ? (
        <div className="crm-box crm-scroll max-h-[28rem]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Channel</th>
                <th scope="col" className="text-right">SPOCs</th>
                <th scope="col" className="text-right">Messages</th>
                <th scope="col" className="text-right">Delivered</th>
                <th scope="col" className="text-right">Opened / read</th>
                <th scope="col" className="text-right">Replied</th>
                <th scope="col" className="text-right">Failed</th>
                <th scope="col">Sender</th>
                <th scope="col">First sent</th>
                <th scope="col">Last sent</th>
              </tr>
            </thead>
            <tbody>
              {camps.map(c => (
                <tr key={c.id}>
                  <td className="max-w-64 truncate" title={c.name}>
                    <CampaignLink id={c.id} name={c.name} />
                  </td>
                  <td><Pill tone={c.channel === 'WHATSAPP' ? 'success' : 'info'}>{c.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}</Pill></td>
                  <td className="text-right tabular-nums">{fmtNumber(c.spocs)}</td>
                  <td className="text-right tabular-nums">{fmtNumber(c.messages)}</td>
                  <td className="text-right tabular-nums">{fmtNumber(c.delivered)} <span className="text-muted-foreground">{pct(c.delivered, c.messages)}</span></td>
                  <td className="text-right tabular-nums">{fmtNumber(c.opened)}</td>
                  <td className="text-right tabular-nums">{c.replied ? <b className="text-emerald-700">{c.replied}</b> : '—'}</td>
                  <td className="text-right tabular-nums">{c.failed ? <span className="text-red-600">{c.failed}</span> : '—'}</td>
                  <td className="max-w-48 truncate text-[12px]" title={c.senders.join('\n')}>{c.senders[0] ?? '—'}{c.senders.length > 1 ? ` +${c.senders.length - 1}` : ''}</td>
                  <td className="whitespace-nowrap text-[12px]">{fmtDateTime(c.first)}</td>
                  <td className="whitespace-nowrap text-[12px]">{fmtDateTime(c.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="crm-box crm-scroll max-h-[28rem]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col">SPOC</th>
                <th scope="col">Designation</th>
                <th scope="col" className="text-right">Mails</th>
                <th scope="col" className="text-right">WhatsApp</th>
                <th scope="col" className="text-right">Delivered</th>
                <th scope="col" className="text-right">Opened / read</th>
                <th scope="col" className="text-right">Replied</th>
                <th scope="col">Last sent</th>
              </tr>
            </thead>
            <tbody>
              {spocs.map(s => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap"><Link href={`/spocs/${s.id}`} className="font-medium hover:underline">{s.name}</Link></td>
                  <td className="max-w-56 truncate" title={s.designation ?? ''}>{s.designation ?? '—'}</td>
                  <td className="text-right tabular-nums">
                    {s.email ? <button type="button" className="text-primary hover:underline" onClick={() => setSpoc({ id: s.id, name: s.name, tab: 'EMAIL' })}>{s.email} ›</button> : '—'}
                  </td>
                  <td className="text-right tabular-nums">
                    {s.wa ? <button type="button" className="text-primary hover:underline" onClick={() => setSpoc({ id: s.id, name: s.name, tab: 'WHATSAPP' })}>{s.wa} ›</button> : '—'}
                  </td>
                  <td className="text-right tabular-nums">{fmtNumber(s.delivered)}</td>
                  <td className="text-right tabular-nums">{fmtNumber(s.opened)}</td>
                  <td className="text-right tabular-nums">{s.replied ? <b className="text-emerald-700">{s.replied}</b> : '—'}</td>
                  <td className="whitespace-nowrap text-[12px]">{fmtDateTime(s.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {spoc && <MessageLogDialog spocId={spoc.id} spocName={spoc.name} initialTab={spoc.tab} onClose={() => setSpoc(null)} />}
    </div>
  );
}
