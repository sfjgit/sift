'use client';
// One timeline, newest first, as a table: when · what · SPOC · detail · by · status.
// Chips filter by kind (with counts); a mail or WhatsApp row opens that SPOC's message history.

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  CheckSquare,
  FileText,
  Handshake,
  History,
  Mail,
  MailOpen,
  MessageCircle,
  MessageSquareReply,
  Phone,
  StickyNote,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Pill, type Tone } from '@/components/common/badges';
import { toast } from 'sonner';
import { MessageLogDialog } from '@/features/campaigns/MessageLog';
import { callPriorityApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { JourneyItem, JourneyKind } from '@/types/journey';

export const KIND: Record<JourneyKind, { label: string; icon: LucideIcon; tone: Tone }> = {
  mail: { label: 'Mail', icon: Mail, tone: 'info' },
  mail_reply: { label: 'Email reply', icon: MailOpen, tone: 'success' },
  wa: { label: 'WhatsApp', icon: MessageCircle, tone: 'primary' },
  wa_reply: { label: 'WA reply', icon: MessageSquareReply, tone: 'success' },
  call: { label: 'Call', icon: Phone, tone: 'warning' },
  task: { label: 'Task', icon: CheckSquare, tone: 'neutral' },
  comment: { label: 'Comment', icon: StickyNote, tone: 'neutral' },
  mql: { label: 'MQL', icon: Target, tone: 'info' },
  meeting: { label: 'Meeting', icon: CalendarCheck, tone: 'violet' },
  proposal: { label: 'Proposal', icon: FileText, tone: 'violet' },
  deal: { label: 'Deal', icon: Handshake, tone: 'success' },
  change: { label: 'Change', icon: History, tone: 'neutral' },
};
const ORDER: JourneyKind[] = [
  'mail',
  'mail_reply',
  'wa',
  'wa_reply',
  'call',
  'mql',
  'meeting',
  'proposal',
  'deal',
  'task',
  'comment',
  'change',
];

const statusTone = (s: string | null): Tone => {
  const v = (s ?? '').toUpperCase();
  if (/REPLIED|WON|COMPLETE|DONE|HELD/.test(v)) return 'success';
  if (/FAIL|BOUNCE|LOST|CANCEL|UNSUB/.test(v)) return 'danger';
  if (/QUEUED|PENDING|OPEN|SCHEDULED/.test(v)) return 'warning';
  if (/OPENED|CLICKED|DELIVERED/.test(v)) return 'primary';
  return 'neutral';
};

export function Timeline({
  items,
  totals,
  showSpoc,
  maxHeight = 'max-h-[70vh]',
}: {
  items: JourneyItem[];
  totals: Record<JourneyKind, number>;
  showSpoc: boolean;
  maxHeight?: string;
}) {
  const [kinds, setKinds] = useState<JourneyKind[]>([]);
  const [text, setText] = useState('');
  const [msgs, setMsgs] = useState<{ id: string; name: string; tab: 'EMAIL' | 'WHATSAPP' } | null>(
    null
  );
  const shown = useMemo(() => {
    const t = text.trim().toLowerCase();
    return items.filter(
      i =>
        (!kinds.length || kinds.includes(i.kind)) &&
        (!t ||
          `${i.title} ${i.detail ?? ''} ${i.spoc?.name ?? ''} ${i.by ?? ''}`
            .toLowerCase()
            .includes(t))
    );
  }, [items, kinds, text]);
  const toggle = (k: JourneyKind) =>
    setKinds(ks => (ks.includes(k) ? ks.filter(x => x !== k) : [...ks, k]));
  const LIMIT = 1500;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {ORDER.filter(k => totals[k] > 0).map(k => {
          const K = KIND[k];
          const on = kinds.includes(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => toggle(k)}
              aria-pressed={on}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors',
                on
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted'
              )}
            >
              <K.icon className="size-3.5" />
              {K.label}
              <span className="tabular font-semibold">{fmtNumber(totals[k])}</span>
            </button>
          );
        })}
        {kinds.length > 0 && (
          <button
            type="button"
            onClick={() => setKinds([])}
            className="text-xs text-primary hover:underline"
          >
            Show all
          </button>
        )}
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Search the history…"
          className="ml-auto h-8 w-56"
          aria-label="Search the history"
        />
      </div>
      {!shown.length ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <div className={cn('crm-box crm-scroll', maxHeight)}>
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col" className="w-36">
                  When
                </th>
                <th scope="col" className="w-28">
                  What
                </th>
                {showSpoc && <th scope="col">SPOC</th>}
                <th scope="col">Detail</th>
                <th scope="col">By</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, LIMIT).map(i => {
                const K = KIND[i.kind];
                const opensMessages = !!i.spoc && !!i.ref?.channel;
                return (
                  <tr
                    key={i.id}
                    className={cn(opensMessages && 'cursor-pointer hover:bg-muted/50')}
                    onClick={
                      opensMessages
                        ? () =>
                            setMsgs({ id: i.spoc!.id, name: i.spoc!.name, tab: i.ref!.channel! })
                        : undefined
                    }
                    title={opensMessages ? 'Open the message history' : undefined}
                  >
                    <td className="whitespace-nowrap tabular text-muted-foreground">
                      {fmtDateTime(i.at)}
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <K.icon className="size-3.5 text-muted-foreground" />
                        {K.label}
                      </span>
                    </td>
                    {showSpoc && (
                      <td className="max-w-[12rem] truncate">
                        {i.spoc ? (
                          <Link
                            href={`/spocs/${i.spoc.id}`}
                            className="hover:text-primary"
                            onClick={e => e.stopPropagation()}
                          >
                            {i.spoc.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">Client</span>
                        )}
                      </td>
                    )}
                    <td className="max-w-[40rem]">
                      <div className="font-medium">{i.title}</div>
                      {i.detail && (
                        <div className="line-clamp-2 text-xs text-muted-foreground">{i.detail}</div>
                      )}
                      {i.ref?.mqlId && i.ref.mqlFile === 'sift' && (
                        <button
                          type="button"
                          className="text-xs text-primary hover:underline"
                          onClick={e => {
                            e.stopPropagation();
                            void callPriorityApi
                              .mqlFile(i.ref!.mqlId!)
                              .then(r => window.open(r.url, '_blank', 'noopener'))
                              .catch((err: unknown) =>
                                toast.error(err instanceof Error ? err.message : 'Could not open')
                              );
                          }}
                        >
                          Open PDF
                        </button>
                      )}
                      {i.ref?.mqlFile === 'caspa' && (
                        <div className="text-[11px] text-muted-foreground">
                          PDF in CASPA storage
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">{i.by ?? '—'}</td>
                    <td>{i.status ? <Pill tone={statusTone(i.status)}>{i.status}</Pill> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length > LIMIT && (
            <p className="p-2 text-center text-xs text-muted-foreground">
              Showing the latest {fmtNumber(LIMIT)} of {fmtNumber(shown.length)} — filter by kind,
              SPOC or search to narrow.
            </p>
          )}
        </div>
      )}
      {msgs && (
        <MessageLogDialog
          spocId={msgs.id}
          spocName={msgs.name}
          initialTab={msgs.tab}
          onClose={() => setMsgs(null)}
        />
      )}
    </div>
  );
}
