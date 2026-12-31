// File: MessageLog.tsx
// Path: src/features/campaigns/MessageLog.tsx
//
// A SPOC's campaign history — CASPA's Email History (emailHistOverlay + campaign_content): who it is, the
// client strip, then one row per message in CASPA's columns, so the rows are the number that was clicked
// (CASPA keeps the follow-ups as columns of one row; here each is its own row with its Stage). WhatsApp has
// its own tab. "View mail" shows exactly what was sent and any reply. Email HTML renders in a sandboxed frame (no scripts).
//
// Cells: MessageLogCell (one count, the SPOC list) and ReachCell (CASPA's ✓ "N campaign mails ›" /
// ✓ "💬 N WhatsApp msgs ›" under email and mobile, the workspace grid).

'use client';

import React, { Fragment, useMemo, useState } from 'react';
import { CalendarDays, Check, Mail, MessageCircle, MessageSquare, X } from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { SegSwitch } from '@/components/caspa/kit';
import { Pill, type Tone } from '@/components/common/badges';
import { Spinner } from '@/components/common/states';
import { spocsApi } from '@/lib/api/endpoints';
import { usePermissions } from '@/features/auth/usePermissions';
import { WhatsAppSendDialog } from '@/features/whatsapp/WhatsAppSendDialog';
import { WhatsAppContactDialog } from '@/features/whatsapp/WhatsAppContactDialog';
import { WaPhone } from '@/features/whatsapp/WaPhone';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { cn } from '@/lib/utils';
import { fmtDateTime, fmtInr, fmtNumber } from '@/lib/format';
import type { RecipientStatus, SpocMessage } from '@/types/campaigns';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';
import { MailFrame } from '@/features/campaigns/TemplatePreview';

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
const STAGE_LABEL: Record<string, string> = {
  FRESH: 'First mail',
  FU1: 'Follow-up 1',
  FU2: 'Follow-up 2',
  FU3: 'Follow-up 3',
  FU4: 'Follow-up 4',
  FU5: 'Follow-up 5',
};
const WA_STATUS: Partial<Record<RecipientStatus, string>> = {
  OPENED: 'READ',
  SENT: 'SENT',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  REPLIED: 'REPLIED',
};

type Tab = 'EMAIL' | 'WHATSAPP';
const NONE = <span className="text-muted-foreground">-</span>;

/** React events from a portal still bubble to the grid row (double-click opens the SPOC, the cell
 *  starts editing, right-click opens the row menu) — stop them at the dialog */
function Fence({ children }: { children: React.ReactNode }) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <span onClick={stop} onDoubleClick={stop} onContextMenu={stop} onKeyDown={stop}>
      {children}
    </span>
  );
}

/** the SPOC list's column: one count, opens the history */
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
        <Fence>
          <MessageLogDialog spocId={spocId} spocName={spocName} onClose={() => setOpen(false)} />
        </Fence>
      )}
    </>
  );
}

export interface Reach {
  mails: number;
  mailDelivered: boolean;
  mailReplied: boolean;
  wa: number;
  waSent: boolean;
  waReplied: boolean;
  /** CASPA's Calendly line: bookings matched by the SPOC's mobile (list rows only) */
  meet?: { active: number; cancelled: number; last: string | null; event: string | null } | null;
}

/** "📅 1 meeting · 07 Oct" under the mobile — CASPA wxc_meetMap */
export function CalendlyLine({ meet }: { meet: Reach['meet'] }) {
  if (!meet) return null;
  const n = meet.active;
  return (
    <div
      className="text-[11px] text-muted-foreground"
      title={`Calendly: ${meet.event ?? 'meeting'}${meet.cancelled ? ` · ${meet.cancelled} cancelled` : ''}`}
    >
      <CalendarDays className="mr-0.5 inline size-3 align-[-2px] text-amber-600" />
      {n} {n === 1 ? 'meeting' : 'meetings'}
      {meet.cancelled > 0 && ` · ${meet.cancelled} cancelled`}
      {meet.last &&
        ` · ${new Date(meet.last).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`}
    </div>
  );
}

/** CASPA's ticks + counts under email / mobile — click to open that channel's history */
export function ReachCell({
  spocId,
  spocName,
  reach,
  channel,
  who,
}: {
  spocId: string;
  spocName: string;
  reach: Reach | undefined;
  channel: Tab;
  /** WhatsApp: the contact pop-up's header (and a number to send to) */
  who?: { designation?: string | null; client?: string | null; phone?: string | null };
}) {
  const [open, setOpen] = useState(false);
  const n = channel === 'EMAIL' ? (reach?.mails ?? 0) : (reach?.wa ?? 0);
  const ok = channel === 'EMAIL' ? reach?.mailDelivered : reach?.waSent;
  const replied = channel === 'EMAIL' ? reach?.mailReplied : reach?.waReplied;
  const dialog =
    open &&
    (channel === 'WHATSAPP' ? (
      <Fence>
        <WhatsAppContactDialog
          spocId={spocId}
          name={spocName}
          designation={who?.designation}
          client={who?.client}
          phone={who?.phone}
          onClose={() => setOpen(false)}
        />
      </Fence>
    ) : (
      <Fence>
        <MessageLogDialog
          spocId={spocId}
          spocName={spocName}
          initialTab={channel}
          onClose={() => setOpen(false)}
        />
      </Fence>
    ));
  // no WhatsApp yet but a number: the mark opens the pop-up to send the first one
  if (!n && channel === 'WHATSAPP' && who?.phone)
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="No WhatsApp sent yet - open to send one"
          className="inline-flex items-center gap-1 rounded text-[11px] text-muted-foreground/80 hover:text-[#128C7E]"
        >
          <WhatsAppIcon className="size-3" /> send ›
        </button>
        {dialog}
      </>
    );
  if (!n)
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/70"
        title={channel === 'EMAIL' ? 'Never mailed' : 'No WhatsApp sent yet'}
      >
        {channel === 'EMAIL' ? <Mail className="size-3" /> : <WhatsAppIcon className="size-3" />}
        <span aria-hidden>–</span>
        <span className="sr-only">{channel === 'EMAIL' ? 'never mailed' : 'no WhatsApp'}</span>
      </span>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={
          channel === 'EMAIL'
            ? ok
              ? 'a campaign mail was delivered'
              : 'no campaign mail delivered yet'
            : ok
              ? 'a WhatsApp went out'
              : 'every WhatsApp failed'
        }
        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
      >
        {ok ? <Check className="size-3 text-emerald-600" /> : <X className="size-3 text-red-600" />}
        {channel === 'EMAIL' ? (
          <Mail className="size-3" />
        ) : (
          <WhatsAppIcon className="size-3 text-[#25D366]" />
        )}
        {n} {channel === 'EMAIL' ? (n === 1 ? 'mail' : 'mails') : n === 1 ? 'msg' : 'msgs'} ›
        {replied && (
          <Pill tone="success" className="ml-0.5 px-1 py-0 text-[10px]">
            replied
          </Pill>
        )}
      </button>
      {dialog}
    </>
  );
}

function Content({ m }: { m: SpocMessage }) {
  const replies = m.events.filter(e => e.type === 'REPLIED');
  const problems = m.events.filter(e => e.reason);
  const isHtml = !!m.body && /<\/?[a-z][\s\S]*>/i.test(m.body);
  return (
    <div className="space-y-2">
      {m.subject && (
        <p className="text-sm">
          <span className="text-muted-foreground">Subject: </span>
          <b>{m.subject}</b>
        </p>
      )}
      {m.body && m.campaign.channel === 'WHATSAPP' ? (
        <WaPhone
          className="max-h-[520px] w-[320px]"
          body={m.body}
          imageUrl={m.campaign.wa?.imageUrl}
          headerType={m.campaign.wa?.headerType}
          footer={m.campaign.wa?.footer}
          buttons={m.campaign.wa?.buttons}
        />
      ) : m.body ? (
        isHtml ? (
          <MailFrame body={m.body} className="h-80 w-full rounded border bg-white" />
        ) : (
          <pre className="max-h-80 overflow-auto rounded border bg-surface p-3 text-[13px] whitespace-pre-wrap font-sans">
            {m.body}
          </pre>
        )
      ) : (
        <p className="text-xs text-muted-foreground">
          The content of this message was not recorded.
        </p>
      )}
      {replies.map((r, i) => (
        <div
          key={i}
          className="rounded border-l-4 border-emerald-500 bg-emerald-50 p-2 text-sm dark:bg-emerald-950/30"
        >
          <p className="text-[11px] text-muted-foreground">
            Reply · {fmtDateTime(r.at)}
            {r.subject ? ` · ${r.subject}` : ''}
          </p>
          <p className="whitespace-pre-wrap">{r.text ?? '(no text)'}</p>
        </div>
      ))}
      {problems.map((p, i) => (
        <p key={i} className="text-xs text-red-600">
          {p.type.toLowerCase()} · {fmtDateTime(p.at)} · {p.reason}
        </p>
      ))}
    </div>
  );
}

export function MessageLogDialog({
  spocId,
  spocName,
  initialTab = 'EMAIL',
  onClose,
}: {
  spocId: string;
  spocName: string;
  initialTab?: Tab;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['spoc-messages', spocId],
    queryFn: () => spocsApi.messages(spocId),
  });
  const head = useQuery({
    queryKey: ['spoc-history-head', spocId],
    queryFn: () => spocsApi.historyHead(spocId),
  });
  const [tab, setTab] = useState<Tab>(initialTab);
  const [open, setOpen] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { can } = usePermissions();
  const all = useMemo(() => q.data ?? [], [q.data]);
  const mails = all.filter(m => m.campaign.channel === 'EMAIL');
  const was = all.filter(m => m.campaign.channel === 'WHATSAPP');
  const mail = tab === 'EMAIL';
  const rows = mail ? mails : was;
  const sentMails = mails.filter(m => m.sentAt).length;
  const queued = mails.length - sentMails;
  const campaigns = new Set(all.filter(m => m.sentAt).map(m => m.campaign.id)).size;
  const at = (m: SpocMessage, t: string) => m.events.find(e => e.type === t)?.at ?? null;
  const when = (d: string | null) => (d ? fmtDateTime(d) : NONE);
  const h = head.data;
  const strip: [string, string | null][] = h
    ? [
        ['Client', h.client.name],
        ['Industry', h.client.industry],
        ['Client Category', h.client.category],
        ['CSR Category', h.client.csrCategory],
        ...(h.client.csrSpentRs !== undefined
          ? [
              ['CSR Spent', h.client.csrSpentRs === null ? null : fmtInr(h.client.csrSpentRs)] as [
                string,
                string | null,
              ],
            ]
          : []),
      ]
    : [];
  const heads = mail
    ? [
        '#', 'Campaign', 'Campaign No', 'Stage', 'Template', 'Subject', 'Created At', 'Created By', 'Sent At',
        'Status', 'Sent To', 'Sender Email', 'Delivered', 'Opened', 'Clicked', 'Replied', 'Last Event', 'Error',
      ] // prettier-ignore
    : ['#', 'Campaign', 'Message', 'Created By', 'Sent At', 'Status', 'Sent To', 'Delivered', 'Read', 'Replied', 'Last Event', 'Error']; // prettier-ignore

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 px-5 py-3 pr-12">
          <DialogTitle>{h?.name ?? spocName}</DialogTitle>
          <DialogDescription>
            {[
              h?.designation,
              h?.email,
              q.data && `${fmtNumber(sentMails)} mail${sentMails === 1 ? '' : 's'}`,
              queued > 0 && `${fmtNumber(queued)} not sent yet`,
              was.length > 0 &&
                `${fmtNumber(was.length)} WhatsApp message${was.length === 1 ? '' : 's'}`,
              q.data && `${fmtNumber(campaigns)} campaign${campaigns === 1 ? '' : 's'}`,
            ]
              .filter(Boolean)
              .join(' · ') || 'Email History'}
          </DialogDescription>
        </DialogHeader>
        <dl className="flex shrink-0 flex-wrap gap-x-9 gap-y-2 border-y bg-muted/50 px-5 py-3">
          {head.isLoading && <p className="text-[13px] text-muted-foreground">Loading…</p>}
          {head.isError && (
            <p className="text-[13px] text-destructive">Could not load the client’s details.</p>
          )}
          {strip.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                {label}
              </dt>
              <dd className="text-[13px] font-semibold">
                {label === 'Client' && h ? (
                  <Link href={`/clients/${h.client.id}`} className="hover:underline">
                    {value}
                  </Link>
                ) : (
                  (value ?? '-')
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="min-h-0 flex-1 overflow-auto px-5 py-3">
          <div className="mb-3 flex items-center gap-2">
            <SegSwitch
              value={tab}
              onChange={v => {
                setTab(v as Tab);
                setOpen(null);
              }}
              options={[
                ['EMAIL', `✉ Email (${fmtNumber(mails.length)})`],
                ['WHATSAPP', `💬 WhatsApp (${fmtNumber(was.length)})`],
              ]}
            />
            {!mail && can('spocs.update') && (
              <Button size="sm" className="ml-auto" onClick={() => setSending(true)}>
                <MessageCircle /> Send WhatsApp
              </Button>
            )}
          </div>
          {sending && (
            <WhatsAppSendDialog
              spocIds={[spocId]}
              preview={{ name: spocName.split(' ')[0] ?? spocName }}
              onClose={() => setSending(false)}
            />
          )}
          {q.isLoading ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Spinner /> Loading…
            </p>
          ) : q.isError ? (
            <p className="py-8 text-center text-sm text-destructive">
              Could not load the history.{' '}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : !rows.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {mail
                ? 'No campaign mails found for this SPOC'
                : 'No WhatsApp messages found for this SPOC'}
            </p>
          ) : (
            <div className="crm-box overflow-x-auto">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    {heads.map(x => (
                      <th key={x} scope="col">
                        {x}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((m, i) => {
                    const isOpen = open === m.id;
                    const status = mail ? m.status : (WA_STATUS[m.status] ?? m.status);
                    const why = m.events.find(e => e.reason)?.reason;
                    const view = (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        className="whitespace-nowrap text-primary hover:underline"
                        onClick={() => setOpen(isOpen ? null : m.id)}
                      >
                        {isOpen ? '▾ Hide' : mail ? '📄 View mail' : '👁 View message'}
                      </button>
                    );
                    return (
                      <Fragment key={m.id}>
                        <tr className={cn(isOpen && 'bg-muted/50')}>
                          <td className="tabular">{i + 1}</td>
                          <td className="min-w-44 font-medium">
                            <CampaignLink id={m.campaign.id} name={m.campaign.name} />
                          </td>
                          {mail && <td className="min-w-32">{m.campaign.campaignNo || NONE}</td>}
                          {mail && (
                            <td className="whitespace-nowrap">{STAGE_LABEL[m.stage] ?? m.stage}</td>
                          )}
                          <td>
                            {!mail && m.campaign.wa?.name && (
                              <span className="mr-2">{m.campaign.wa.name}</span>
                            )}
                            {view}
                          </td>
                          {mail && (
                            <td className="max-w-72 min-w-40" title={m.subject ?? ''}>
                              {m.subject
                                ? m.subject.length > 70
                                  ? `${m.subject.slice(0, 70)}…`
                                  : m.subject
                                : NONE}
                            </td>
                          )}
                          {mail && (
                            <td className="whitespace-nowrap">{fmtDateTime(m.createdAt)}</td>
                          )}
                          <td className="whitespace-nowrap">
                            {m.campaign.createdBy?.name ?? NONE}
                          </td>
                          <td className="whitespace-nowrap">{when(m.sentAt)}</td>
                          <td>
                            <Pill tone={TONE[m.status]}>
                              {status.charAt(0) + status.slice(1).toLowerCase()}
                            </Pill>
                          </td>
                          <td className="whitespace-nowrap">
                            {(mail ? m.email : m.phone) || NONE}
                          </td>
                          {mail && <td className="whitespace-nowrap">{m.senderEmail || NONE}</td>}
                          <td className="whitespace-nowrap">
                            {when(m.deliveredAt ?? at(m, 'DELIVERED'))}
                          </td>
                          <td className="whitespace-nowrap">
                            {when(m.openedAt ?? at(m, 'OPENED'))}
                          </td>
                          {mail && <td className="whitespace-nowrap">{when(at(m, 'CLICKED'))}</td>}
                          <td className="whitespace-nowrap">{when(m.repliedAt)}</td>
                          <td className="whitespace-nowrap">{when(m.lastEventAt)}</td>
                          <td className="max-w-64 truncate" title={why ?? ''}>
                            {why ?? NONE}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-muted/30">
                            <td />
                            <td colSpan={heads.length - 1} className="py-3">
                              <div className="max-w-4xl">
                                <Content m={m} />
                              </div>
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
      </DialogContent>
    </Dialog>
  );
}
