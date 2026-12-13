// File: MessageLog.tsx
// Path: src/features/campaigns/MessageLog.tsx
//
// A SPOC's campaign message history — CASPA's "WhatsApp Msgs". The column shows a count; click
// it to see every message sent, with the provider's events (delivered / opened / replied). The
// events come from the webhooks, so this is the real record of what reached the person.

'use client';

import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Pill, type Tone } from '@/components/common/badges';
import { Spinner } from '@/components/common/states';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import type { RecipientStatus } from '@/types/campaigns';

const TONE: Record<RecipientStatus, Tone> = {
  PENDING: 'neutral',
  QUEUED: 'neutral',
  SENT: 'info',
  DELIVERED: 'info',
  OPENED: 'primary',
  CLICKED: 'primary',
  REPLIED: 'success',
  BOUNCED: 'danger',
  FAILED: 'danger',
  UNSUBSCRIBED: 'warning',
};

/** the column cell: a button showing the message count, opening the log */
export function MessageLogCell({
  spocId,
  spocName,
  count,
}: {
  spocId: string;
  spocName: string;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  if (!count) return <span className="text-muted-foreground">—</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded px-1 text-[13px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <MessageSquare className="size-3.5" /> {count}
      </button>
      {open && (
        <MessageLogDialog spocId={spocId} spocName={spocName} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function MessageLogDialog({
  spocId,
  spocName,
  onClose,
}: {
  spocId: string;
  spocName: string;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['spoc-messages', spocId],
    queryFn: () => spocsApi.messages(spocId),
  });
  const rows = q.data ?? [];

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Messages to {spocName}</DialogTitle>
          <DialogDescription>
            Every campaign message, with what the provider reported back.
          </DialogDescription>
        </DialogHeader>
        {q.isLoading ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Spinner /> Loading…
          </p>
        ) : !rows.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {rows.map(m => (
              <li key={m.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[13.5px]">{m.campaign.name}</span>
                  <Pill tone={m.campaign.channel === 'WHATSAPP' ? 'success' : 'info'}>
                    {m.campaign.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
                  </Pill>
                  <Pill tone="neutral">{m.stage === 'FRESH' ? 'Fresh' : m.stage}</Pill>
                  <Pill tone={TONE[m.status]}>{m.status}</Pill>
                </div>
                {m.campaign.campaignNo && (
                  <p className="mt-1 text-[13px] text-muted-foreground">{m.campaign.campaignNo}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  to {m.campaign.channel === 'WHATSAPP' ? m.phone : m.email}
                  {m.senderEmail ? ` · from ${m.senderEmail}` : ''}
                  {m.sentAt ? ` · sent ${fmtDateTime(m.sentAt)}` : ''}
                </p>
                {m.events.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.events.map((e, i) => (
                      <span
                        key={i}
                        className="rounded bg-surface px-1.5 py-0.5 text-[11px] text-muted-foreground"
                        title={fmtDateTime(e.at)}
                      >
                        {e.type.toLowerCase()}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
