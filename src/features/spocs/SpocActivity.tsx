// File: SpocActivity.tsx
// Path: src/features/spocs/SpocActivity.tsx
//
// CASPA SPOC activity pop-up (activityModalOverlay): one SPOC's Comments · Tasks · Sales Status ·
// Emails as tabs with counts, opened from the grid's "N ›" cells without leaving the roster.
// Emails = the hand-made "Email Sent" marks (CASPA s_emails) + the campaign mails it got
// (the full mail with content opens in the message log).

'use client';

import { useState } from 'react';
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
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/common/badges';
import { Count, StripTab } from '@/components/caspa/kit';
import { Spinner } from '@/components/common/states';
import { MessageLogDialog } from '@/features/campaigns/MessageLog';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtDate, fmtDateTime } from '@/lib/format';
import type { ActivityTab, SpocActivity } from '@/types/spocActivity';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';

const LABEL: Record<ActivityTab, string> = {
  comment: 'Comments',
  task: 'Tasks',
  status: 'Sales Status',
  emails: 'Emails',
  calendly: 'Calendly',
};
const count = (d: SpocActivity, t: ActivityTab) =>
  t === 'comment'
    ? d.comments.length
    : t === 'task'
      ? d.tasks.length
      : t === 'status'
        ? d.salesStatus.history.length + (d.salesStatus.current ? 1 : 0)
        : t === 'calendly'
          ? d.calendly.length
          : d.emails.marks.length + d.emails.campaigns.length;
const empty = (cols: number, what: string) => (
  <tr>
    <td colSpan={cols} className="py-6 text-center text-muted-foreground">
      No {what} for this SPOC
    </td>
  </tr>
);

export function SpocActivityDialog({
  spocId,
  initial = 'comment',
  onClose,
}: {
  spocId: string;
  initial?: ActivityTab;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['spoc-activity', spocId],
    queryFn: () => spocsApi.activity(spocId),
  });
  const [tab, setTab] = useState<ActivityTab>(initial);
  const [log, setLog] = useState(false);
  const d = q.data;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle>
            {d ? (
              <Link href={`/spocs/${d.spoc.id}`} className="hover:underline">
                {d.spoc.name}
              </Link>
            ) : (
              'SPOC activity'
            )}
          </DialogTitle>
          <DialogDescription>
            {d
              ? `${d.spoc.client.name} — ${(['comment', 'task', 'status', 'emails'] as const).map(t => `${count(d, t)} ${LABEL[t].toLowerCase()}`).join(' · ')}`
              : 'Comments, tasks, sales status and emails'}
          </DialogDescription>
        </DialogHeader>
        {q.isLoading || !d ? (
          <div className="flex justify-center py-8">
            {q.isError ? <p className="text-sm text-destructive">Could not load.</p> : <Spinner />}
          </div>
        ) : (
          <>
            <div
              className="flex shrink-0 flex-wrap border-b px-5"
              role="group"
              aria-label="Activity"
            >
              {(['comment', 'task', 'status', 'emails', 'calendly'] as const).map(t => (
                <StripTab key={t} on={tab === t} onClick={() => setTab(t)}>
                  {LABEL[t]} <Count n={count(d, t)} />
                </StripTab>
              ))}
            </div>
            <div className="crm-box crm-scroll mx-5 my-3 max-h-none! min-h-0">
              <table className="crm-sheet">
                {tab === 'comment' && (
                  <>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className="w-8">#</th>
                        <th>Comment</th>
                        <th>By</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.comments.length && empty(4, 'comments')}
                      {d.comments.map((c, i) => (
                        <tr key={c.id}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td className="max-w-[40rem] whitespace-pre-wrap">{c.text}</td>
                          <td className="whitespace-nowrap">{c.by ?? '—'}</td>
                          <td className="whitespace-nowrap">
                            {fmtDateTime(c.at)}
                            {c.editedAt ? ' (edited)' : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
                {tab === 'task' && (
                  <>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className="w-8">#</th>
                        <th>Task</th>
                        <th>Kind</th>
                        <th>Due</th>
                        <th>Status</th>
                        <th>Assignee</th>
                        <th>Created</th>
                        <th>Closed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.tasks.length && empty(8, 'tasks')}
                      {d.tasks.map((t, i) => (
                        <tr key={t.id}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td className="max-w-80">
                            <div className="font-medium">{t.title}</div>
                            {t.notes && (
                              <div className="text-[12px] whitespace-pre-wrap text-muted-foreground">
                                {t.notes}
                              </div>
                            )}
                          </td>
                          <td>{t.kind.charAt(0) + t.kind.slice(1).toLowerCase()}</td>
                          <td className="whitespace-nowrap">
                            {t.dueAt ? fmtDateTime(t.dueAt) : '—'}
                          </td>
                          <td>
                            <Pill tone={t.status === 'OPEN' ? 'warning' : 'success'}>
                              {t.status.charAt(0) + t.status.slice(1).toLowerCase()}
                            </Pill>
                          </td>
                          <td className="whitespace-nowrap">{t.assignee ?? '—'}</td>
                          <td className="whitespace-nowrap">
                            {fmtDate(t.createdAt)}
                            {t.createdBy ? ` · ${t.createdBy}` : ''}
                          </td>
                          <td className="max-w-60">
                            {t.closedAt
                              ? `${fmtDate(t.closedAt)}${t.closeNote ? ` — ${t.closeNote}` : ''}`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
                {tab === 'status' && (
                  <>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className="w-8">#</th>
                        <th>Sales status</th>
                        <th>By</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.salesStatus.current &&
                        !d.salesStatus.history.length &&
                        empty(4, 'sales status')}
                      {d.salesStatus.current && (
                        <tr className="font-medium">
                          <td>Now</td>
                          <td>{d.salesStatus.current}</td>
                          <td>—</td>
                          <td>{d.salesStatus.at ? fmtDateTime(d.salesStatus.at) : '—'}</td>
                        </tr>
                      )}
                      {d.salesStatus.history.map((h, i) => (
                        <tr key={h.id}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td>{h.change}</td>
                          <td>{h.by ?? '—'}</td>
                          <td className="whitespace-nowrap">{fmtDateTime(h.at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
                {tab === 'emails' && (
                  <>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className="w-8">#</th>
                        <th>Email</th>
                        <th>Status</th>
                        <th>By</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.emails.marks.length && !d.emails.campaigns.length && empty(5, 'emails')}
                      {d.emails.marks.map((m, i) => (
                        <tr key={m.id}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td>Sent by hand</td>
                          <td>{m.status}</td>
                          <td>{m.by ?? '—'}</td>
                          <td className="whitespace-nowrap">{fmtDateTime(m.at)}</td>
                        </tr>
                      ))}
                      {d.emails.campaigns.map((c, i) => (
                        <tr key={c.id}>
                          <td className="text-muted-foreground">{d.emails.marks.length + i + 1}</td>
                          <td className="max-w-80 truncate" title={c.campaign.name}>
                            <CampaignLink
                              id={c.campaign.id}
                              name={`Campaign · ${c.campaign.name}`}
                            />
                          </td>
                          <td>
                            {c.repliedAt ? (
                              <Pill tone="success">Replied</Pill>
                            ) : (
                              c.status.charAt(0) + c.status.slice(1).toLowerCase()
                            )}
                          </td>
                          <td>—</td>
                          <td className="whitespace-nowrap">
                            {c.sentAt ? fmtDateTime(c.sentAt) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
                {tab === 'calendly' && (
                  <>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className="w-8">#</th>
                        <th>Event</th>
                        <th>Status</th>
                        <th>Meeting</th>
                        <th>Booked</th>
                        <th>Invitee</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.calendly.length && empty(7, 'Calendly bookings')}
                      {d.calendly.map((c, i) => (
                        <tr key={c.id}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td className="max-w-64 truncate" title={c.eventName ?? ''}>
                            {c.joinUrl ? (
                              <a
                                href={c.joinUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary hover:underline"
                              >
                                {c.eventName ?? 'Meeting'}
                              </a>
                            ) : (
                              (c.eventName ?? '—')
                            )}
                          </td>
                          <td>
                            {c.eventStatus === 'canceled' ? (
                              <span title={c.cancelReason ?? undefined}>
                                <Pill tone="danger">Cancelled</Pill>
                              </span>
                            ) : (
                              <Pill tone="success">Active</Pill>
                            )}
                          </td>
                          <td className="whitespace-nowrap">
                            {c.startTime ? fmtDateTime(c.startTime) : '—'}
                          </td>
                          <td className="whitespace-nowrap">
                            {c.bookedAt ? fmtDateTime(c.bookedAt) : '—'}
                          </td>
                          <td>{c.inviteeName ?? '—'}</td>
                          <td className="max-w-64 truncate" title={c.notes ?? ''}>
                            {c.notes ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
              </table>
            </div>
            {tab === 'emails' && d.emails.campaigns.length > 0 && (
              <div className="shrink-0 px-5 pb-4">
                <Button size="sm" variant="outline" onClick={() => setLog(true)}>
                  Open the mails with their content
                </Button>
              </div>
            )}
          </>
        )}
        {log && d && (
          <MessageLogDialog
            spocId={d.spoc.id}
            spocName={d.spoc.name}
            onClose={() => setLog(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** grid cell: "N ›" that opens the pop-up on one tab (clicks don't reach the row) */
export function ActivityCell({
  spocId,
  tab,
  children,
}: {
  spocId: string;
  tab: ActivityTab;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <span onClick={stop} onDoubleClick={stop} onKeyDown={stop} data-no-row-click>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full text-left hover:text-primary"
      >
        {children}
      </button>
      {open && <SpocActivityDialog spocId={spocId} initial={tab} onClose={() => setOpen(false)} />}
    </span>
  );
}
