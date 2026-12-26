'use client';
// One contact's WhatsApp, full screen - what CASPA's WhatsApp icon pop-up shows (wa_history + the
// approved messages), laid out the sift way:
//   who it is · how often they were messaged and what came back · every message with its
//   sent / delivered / read / replied times (open one to see it as it arrived) · then the approved
//   messages side by side, as they will arrive, to pick one and send.
// sift never sends: Send queues it and n8n sends it within minutes.

import { Fragment, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  MessageCircleReply,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/common/states';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { spocsApi, whatsappApi } from '@/lib/api/endpoints';
import { usePermissions } from '@/features/auth/usePermissions';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SpocMessage } from '@/types/campaigns';
import type { WaSendResult } from '@/types/whatsapp';
import { WaPhone, buSl } from './WaPhone';
import { WaPicker } from './WaPicker';

const DELIVERED = new Set(['DELIVERED', 'OPENED', 'CLICKED', 'REPLIED']);
const READ = new Set(['OPENED', 'CLICKED', 'REPLIED']);
const at = (m: SpocMessage, t: string) => m.events.find(e => e.type === t)?.at ?? null;
const timeOf = (d: string | null) =>
  d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : null;

/** sent → delivered → read → replied, each with its time; or why it failed / that it is queued */
function Progress({ m }: { m: SpocMessage }) {
  if (m.status === 'FAILED' || m.status === 'BOUNCED') {
    const why = m.events.find(e => e.reason)?.reason;
    return (
      <span className="inline-flex items-start gap-1.5 text-[12px] text-red-600 dark:text-red-400">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
        <span>
          <b>Not delivered</b>
          {m.sentAt && (
            <span className="text-muted-foreground"> · tried {fmtDateTime(m.sentAt)}</span>
          )}
          {why && <span className="block text-muted-foreground">{why}</span>}
        </span>
      </span>
    );
  }
  if (!m.sentAt)
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Clock className="size-3.5" /> Queued - goes out within minutes
      </span>
    );
  const delivered = m.deliveredAt ?? at(m, 'DELIVERED');
  const read = m.openedAt ?? at(m, 'OPENED');
  const steps: {
    label: string;
    when: string | null;
    done: boolean;
    icon: ReactNode;
    tone: string;
  }[] = [
    {
      label: 'Sent',
      when: m.sentAt,
      done: true,
      icon: <Check className="size-3" />,
      tone: 'text-muted-foreground',
    },
    {
      label: 'Delivered',
      when: delivered,
      done: !!delivered || DELIVERED.has(m.status),
      icon: <CheckCheck className="size-3" />,
      tone: 'text-muted-foreground',
    },
    {
      label: 'Read',
      when: read,
      done: !!read || READ.has(m.status),
      icon: <CheckCheck className="size-3" />,
      tone: 'text-sky-600 dark:text-sky-400',
    },
  ];
  if (m.repliedAt || m.status === 'REPLIED')
    steps.push({
      label: 'Replied',
      when: m.repliedAt,
      done: true,
      icon: <MessageCircleReply className="size-3" />,
      tone: 'text-emerald-600 dark:text-emerald-400',
    });
  return (
    <ol className="flex flex-col gap-0.5 text-[12px]">
      {steps.map(s => (
        <li key={s.label} className={cn('flex items-center gap-1.5', !s.done && 'opacity-50')}>
          <span
            className={cn(
              'inline-flex w-[5.5rem] items-center gap-1 font-medium',
              s.done ? s.tone : 'text-muted-foreground'
            )}
          >
            {s.icon} {s.label}
          </span>
          <span className="text-muted-foreground">
            {s.done ? (s.when ? fmtDateTime(s.when) : 'time not reported') : 'not yet'}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Figure({ n, label, tone }: { n: number; label: string; tone?: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <b className={cn('text-lg tabular-nums', tone)}>{fmtNumber(n)}</b>
      <span className="text-[12px] text-muted-foreground">{label}</span>
    </span>
  );
}

export function WhatsAppContactDialog({
  spocId,
  name,
  designation,
  client,
  phone,
  onClose,
}: {
  spocId: string;
  name: string;
  designation?: string | null;
  client?: string | null;
  phone?: string | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const canSend = can('spocs.update') && !!phone;
  const hist = useQuery({
    queryKey: ['spoc-messages', spocId],
    queryFn: () => spocsApi.messages(spocId),
  });
  const offered = useQuery({
    queryKey: ['whatsapp', 'messages'],
    queryFn: whatsappApi.messages,
    enabled: canSend,
  });
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WaSendResult | null>(null);

  const rows = useMemo(
    () => (hist.data ?? []).filter(m => m.campaign.channel === 'WHATSAPP'),
    [hist.data]
  );
  const sent = useMemo(
    () =>
      new Set(
        rows
          .filter(m => m.status !== 'FAILED' && m.status !== 'BOUNCED' && m.campaign.wa)
          .map(m => m.campaign.wa!.id)
      ),
    [rows]
  );
  const list = offered.data ?? [];
  const chosen = list.find(m => m.id === pick) ?? null;
  const who = { name: name.split(' ')[0] ?? name, designation, client };

  const went = rows.filter(m => m.sentAt);
  const counts = {
    sent: went.length,
    delivered: went.filter(m => DELIVERED.has(m.status) || m.deliveredAt).length,
    read: went.filter(m => READ.has(m.status) || m.openedAt).length,
    replied: went.filter(m => m.status === 'REPLIED' || m.repliedAt).length,
    failed: rows.filter(m => m.status === 'FAILED' || m.status === 'BOUNCED').length,
  };
  const last = went[0];

  const send = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const r = await whatsappApi.send([spocId], chosen.id);
      setResult(r);
      if (r.accepted) setPick(null);
      void qc.invalidateQueries({ queryKey: ['spoc-messages', spocId] });
      void qc.invalidateQueries({ queryKey: ['whatsapp'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not queue the message');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-svh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 ring-0 sm:max-w-none data-open:zoom-in-100 data-open:slide-in-from-bottom-2"
      >
        {/* who */}
        <header className="flex shrink-0 items-center gap-3 border-b px-4 py-2.5 md:px-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#25D366]/15 text-[#128C7E]">
            <WhatsAppIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base font-semibold">{name}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-2 text-[12px]">
              {designation && <span>{designation}</span>}
              {client && <span>· {client}</span>}
              {phone ? (
                <>
                  <span aria-hidden>·</span>
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    <Phone className="size-3" /> {phone}
                  </a>
                </>
              ) : (
                <span className="text-amber-700 dark:text-amber-400">· no mobile number</span>
              )}
            </DialogDescription>
          </div>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">Esc to close</span>
          <Button variant="ghost" size="icon-sm" onClick={onClose} title="Close (Esc)">
            <X />
            <span className="sr-only">Close</span>
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto flex max-w-[1500px] flex-col gap-5 px-4 py-4 md:px-6">
            {/* how it went */}
            <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-muted/30 px-4 py-3">
              {hist.isLoading ? (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner /> Loading…
                </span>
              ) : !rows.length ? (
                <span className="text-sm text-muted-foreground">
                  No WhatsApp has gone to {who.name} yet.
                </span>
              ) : (
                <>
                  <Figure
                    n={counts.sent}
                    label={counts.sent === 1 ? 'message sent' : 'messages sent'}
                  />
                  <Figure n={counts.delivered} label="delivered" />
                  <Figure n={counts.read} label="read" tone="text-sky-600 dark:text-sky-400" />
                  <Figure
                    n={counts.replied}
                    label="replied"
                    tone="text-emerald-600 dark:text-emerald-400"
                  />
                  {counts.failed > 0 && (
                    <Figure n={counts.failed} label="not delivered" tone="text-red-600" />
                  )}
                  {last && (
                    <span className="ml-auto text-[12px] text-muted-foreground">
                      Last on <b className="text-foreground">{fmtDateTime(last.sentAt)}</b> by{' '}
                      {last.campaign.createdBy?.name ?? 'the automatic queue'}
                    </span>
                  )}
                </>
              )}
            </section>

            {/* every message */}
            {rows.length > 0 && (
              <section className="flex flex-col gap-2">
                <h3 className="text-[13px] font-semibold">Messages sent</h3>
                <div className="crm-box">
                  <table className="crm-sheet">
                    <thead>
                      <tr>
                        <th scope="col" className="w-8" />
                        <th scope="col">When</th>
                        <th scope="col">Message</th>
                        <th scope="col">BU · service line</th>
                        <th scope="col">Sent by</th>
                        <th scope="col">What happened</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(m => {
                        const isOpen = open === m.id;
                        const reply = m.events.filter(e => e.type === 'REPLIED');
                        return (
                          <Fragment key={m.id}>
                            <tr
                              className={cn('cursor-pointer align-top', isOpen && 'bg-muted/40')}
                              onClick={() => setOpen(isOpen ? null : m.id)}
                            >
                              <td className="text-muted-foreground">
                                {isOpen ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronRight className="size-4" />
                                )}
                              </td>
                              <td className="whitespace-nowrap">
                                {m.sentAt ? (
                                  fmtDateTime(m.sentAt)
                                ) : (
                                  <span className="text-muted-foreground">queued</span>
                                )}
                              </td>
                              <td>
                                <span className="font-medium">
                                  {m.campaign.wa?.name ?? m.campaign.name}
                                </span>
                                <span className="ml-2 inline-flex items-center gap-1 text-[12px] text-primary">
                                  <Eye className="size-3.5" /> {isOpen ? 'Hide' : 'See it'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap text-muted-foreground">
                                {buSl(m.campaign.wa?.recordType, m.campaign.wa?.serviceLine) || '—'}
                              </td>
                              <td className="whitespace-nowrap">
                                {m.campaign.createdBy?.name ?? (
                                  <span className="text-muted-foreground">Automatic queue</span>
                                )}
                              </td>
                              <td>
                                <Progress m={m} />
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="bg-muted/20">
                                <td />
                                <td colSpan={5} className="py-3">
                                  <div className="flex flex-wrap items-start gap-4">
                                    {m.body ? (
                                      <WaPhone
                                        className="max-h-[520px] w-[320px]"
                                        body={m.body}
                                        imageUrl={m.campaign.wa?.imageUrl}
                                        headerType={m.campaign.wa?.headerType}
                                        footer={m.campaign.wa?.footer}
                                        buttons={m.campaign.wa?.buttons}
                                        who={who}
                                        time={timeOf(m.sentAt)}
                                        read={READ.has(m.status) || !!m.openedAt}
                                      />
                                    ) : (
                                      <p className="text-xs text-muted-foreground">
                                        The text of this message was not recorded.
                                      </p>
                                    )}
                                    {reply.length > 0 && (
                                      <div className="flex max-w-md flex-col gap-2">
                                        {reply.map((r, i) => (
                                          <div
                                            key={i}
                                            className="rounded-lg border-l-4 border-emerald-500 bg-emerald-50 p-2.5 text-sm dark:bg-emerald-950/30"
                                          >
                                            <p className="text-[11px] text-muted-foreground">
                                              {who.name} replied · {fmtDateTime(r.at)}
                                            </p>
                                            <p className="whitespace-pre-wrap">
                                              {r.text ?? '(no text)'}
                                            </p>
                                          </div>
                                        ))}
                                      </div>
                                    )}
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
              </section>
            )}

            {/* send one */}
            {canSend ? (
              <section className="flex flex-col gap-2">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="text-[13px] font-semibold">Send a WhatsApp</h3>
                    <p className="text-[12px] text-muted-foreground">
                      Only admin-approved messages can start a chat. Each one is shown as it will
                      arrive - the{' '}
                      <mark className="rounded bg-emerald-100/80 px-0.5 text-inherit dark:bg-emerald-900/40">
                        highlighted
                      </mark>{' '}
                      parts are filled in for {who.name}.
                    </p>
                  </div>
                </div>
                {result && (
                  <div
                    className={cn(
                      'flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm',
                      result.accepted
                        ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
                        : 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30'
                    )}
                  >
                    {result.accepted ? (
                      <>
                        <Check className="size-4 text-emerald-600" /> Queued - it goes out within
                        minutes.
                        <Link href="/whatsapp" className="ml-auto text-primary hover:underline">
                          Track it in My WhatsApp →
                        </Link>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="size-4 text-amber-600" /> Not sent:{' '}
                        {result.refused[0]?.text ?? 'refused'}
                      </>
                    )}
                  </div>
                )}
                {offered.isLoading ? (
                  <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Spinner /> Loading approved messages…
                  </p>
                ) : !list.length ? (
                  <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                    No approved message has room left right now. Ask the WhatsApp admin to approve
                    one.
                  </p>
                ) : (
                  <WaPicker list={list} value={pick} onChange={setPick} who={who} sent={sent} />
                )}
              </section>
            ) : (
              !phone && (
                <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
                  Add a mobile number to {who.name}&apos;s record to send a WhatsApp.
                </p>
              )
            )}
          </div>
        </div>

        {/* the send bar */}
        {canSend && list.length > 0 && (
          <footer className="flex shrink-0 items-center gap-3 border-t bg-background px-4 py-2.5 md:px-6">
            {error ? (
              <span className="text-sm text-destructive">{error}</span>
            ) : chosen ? (
              <span className="min-w-0 truncate text-sm">
                <span className="text-muted-foreground">Sending </span>
                <b>{chosen.name}</b>
                <span className="text-muted-foreground"> to {who.name}</span>
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">Pick a message above.</span>
            )}
            <Button variant="ghost" className="ml-auto" onClick={onClose}>
              Close
            </Button>
            <Button
              disabled={!chosen || busy}
              onClick={send}
              className="bg-[#128C7E] text-white hover:bg-[#0f7a6e]"
            >
              {busy ? <Spinner /> : <Send />} Send WhatsApp
            </Button>
          </footer>
        )}
      </DialogContent>
    </Dialog>
  );
}
