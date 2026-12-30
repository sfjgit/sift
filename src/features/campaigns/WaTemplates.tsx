// File: WaTemplates.tsx
// Path: src/features/campaigns/WaTemplates.tsx
//
// G3 — CASPA's WA Templates tab (view_spoc_csr_dashboard.php #wxCampPaneTemplates, ctOpen / ctRender): the WhatsApp
// messages the admin switched on for this list (approved by WhatsApp, with sends left), each drawn as it arrives on
// the phone, how often it was already sent, search + category, ↻ Refresh, and "✓ Use for campaign" (→ WA Create
// Campaign with that message chosen), 📊 Report (G5, the WhatsApp Report for that message). New messages are added in the WhatsApp admin screen.

'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CONTROL, GO_BTN } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi, whatsappApi } from '@/lib/api/endpoints';
import { fmtDate, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { WaPhone } from './WaCreate';

export function WaTemplatesPane({
  onUse,
  onReport,
}: {
  onUse: (msgId: string) => void;
  /** G5: the WhatsApp Report for this message */
  onReport?: (msgName: string) => void;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const msgs = useQuery({ queryKey: ['whatsapp', 'messages'], queryFn: whatsappApi.messages });
  const usage = useQuery({ queryKey: ['wa-campaigns', 'usage'], queryFn: waCampaignsApi.usage });
  const all = useMemo(() => msgs.data ?? [], [msgs.data]);
  const cats = useMemo(
    () => [...new Set(all.map(m => (m.category ?? '').trim()).filter(Boolean))].sort(),
    [all]
  );
  const list = all.filter(
    m =>
      (!cat || (m.category ?? '').trim() === cat) &&
      (!q || `${m.name} ${m.template?.body ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  );
  const refresh = () => void (msgs.refetch(), usage.refetch());
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          className={cn(CONTROL, 'w-64')}
          placeholder="Search message name or text…"
          aria-label="Search messages"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <select
          className={cn(CONTROL, 'w-auto')}
          aria-label="Category"
          value={cat}
          onChange={e => setCat(e.target.value)}
        >
          <option value="">All categories</option>
          {cats.map(c => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          title="Load the messages again"
          disabled={msgs.isFetching}
          onClick={refresh}
        >
          ↻ Refresh
        </Button>
      </div>
      {!!all.length && (
        <p className="text-muted-foreground">
          {list.length} of {all.length} message{all.length === 1 ? '' : 's'} the admin switched on
          for this list (approved by WhatsApp, with sends left). New messages are added in the
          WhatsApp admin screen.
        </p>
      )}
      {msgs.isError && <p className="text-destructive">{toApiError(msgs.error).message}</p>}
      {msgs.isLoading ? (
        <p className="py-6 text-center text-muted-foreground">Loading the WhatsApp messages…</p>
      ) : !all.length ? (
        <p className="py-6 text-center text-muted-foreground">
          No WhatsApp message is switched on for this list yet. The admin switches messages on in
          the WhatsApp admin screen once WhatsApp approves the template.
        </p>
      ) : !list.length ? (
        <p className="py-6 text-center text-muted-foreground">No message matches the search</p>
      ) : (
        <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3 overflow-auto">
          {list.map(m => {
            const u = usage.data?.[m.id];
            return (
              <div key={m.id} className="flex flex-col gap-2 rounded-lg border p-3">
                <div>
                  <b>{m.name}</b>
                  <div className="text-[10px] text-muted-foreground">
                    {[m.serviceLine, m.category].filter(Boolean).join(' / ')} · {fmtNumber(m.room)}{' '}
                    sends left
                  </div>
                </div>
                <div className="text-[11px]">
                  {u ? (
                    <>
                      <span className="font-medium text-emerald-700">Sent {fmtNumber(u.n)}×</span>{' '}
                      <span className="text-muted-foreground">last {fmtDate(u.last)}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Not sent to this list yet</span>
                  )}
                </div>
                <WaPhone m={m} />
                {m.summary && <p className="text-[11px] text-muted-foreground">{m.summary}</p>}
                <div className="mt-auto flex gap-1">
                  <Button size="sm" className={cn(GO_BTN, 'flex-1')} onClick={() => onUse(m.id)}>
                    ✓ Use for campaign
                  </Button>
                  {u && onReport && (
                    <Button size="sm" variant="outline" onClick={() => onReport(m.name)}>
                      📊 Report
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
