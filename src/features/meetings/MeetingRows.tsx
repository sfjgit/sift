// File: MeetingRows.tsx
// Path: src/features/meetings/MeetingRows.tsx
//
// The one list of meetings, and the one way to open one (10 Dec 2026).
//
// Every page that shows meetings — a client, a SPOC, the Meetings page — uses this. There is no
// second copy of the row, the badges or the open/close behaviour to keep in step, and no sheet
// or dialog anywhere: a meeting opens IN PLACE, directly under its own row, so the list you
// came from is still on screen and still where you left it.
//
// One open at a time. The row is a real <button> with aria-expanded / aria-controls, so the
// form is announced as belonging to that row, and closing puts the keyboard back on the row you
// opened — not at the top of the page.

'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { CalendarClock, ChevronDown, IndianRupee, Paperclip, Users } from 'lucide-react';
import { Pill } from '@/components/common/badges';
import { UserAvatar } from '@/components/common/UserAvatar';
import { fmtInr, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MeetingListItem } from '@/types/meetings';
import { MeetingForm } from './MeetingForm';

export interface MeetingRowsProps {
  rows: MeetingListItem[];
  loading?: boolean;
  /** a client's or a SPOC's own list already knows the client */
  showClient?: boolean;
  /** day headings, the way the Meetings page reads */
  groupByDay?: boolean;
  empty?: React.ReactNode;
  /** opened straight away (a meeting just created here) */
  openTaskId?: string | null;
  onOpenChange?: (taskId: string | null) => void;
}

const dayTitle = (iso: string | null) => {
  if (!iso) return 'No date';
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return 'Today';
  if (same(d, tomorrow)) return 'Tomorrow';
  return format(d, 'EEEE, d MMM yyyy');
};

/** the state of a meeting, as one badge — the same words everywhere it is shown */
function StatusPill({ m }: { m: MeetingListItem }) {
  if (m.meeting?.approvalStatus === 'PENDING') return <Pill tone="warning">Needs approval</Pill>;
  if (m.meeting?.approvalStatus === 'REJECTED') return <Pill tone="danger">Sent back</Pill>;
  if (m.meeting?.approvalStatus === 'APPROVED') return <Pill tone="success">Approved</Pill>;
  if (m.status === 'DONE') return <Pill tone="success">{m.meeting?.meetingStatus ?? 'Held'}</Pill>;
  if (m.dueAt && new Date(m.dueAt) < new Date()) return <Pill tone="danger">Overdue</Pill>;
  return <Pill tone="info">Planned</Pill>;
}

function Row({
  m,
  showClient,
  open,
  onToggle,
  buttonRef,
}: {
  m: MeetingListItem;
  showClient: boolean;
  open: boolean;
  onToggle: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}) {
  const rowId = `meeting-row-${m.id}`;
  const formId = `meeting-form-${m.id}`;
  const revenue = Number(m.meeting?.revenueAmountRs ?? 0);

  return (
    <li className={cn(open && 'bg-primary/[0.03]')}>
      <h3 className="m-0">
        <button
          type="button"
          id={rowId}
          ref={buttonRef}
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={open ? formId : undefined}
          className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ChevronDown
            aria-hidden
            className={cn(
              'mt-1 size-4 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180 text-primary'
            )}
          />
          <span className="w-28 shrink-0 pt-px text-[13px] font-semibold tabular max-sm:hidden">
            {m.dueAt ? format(new Date(m.dueAt), 'd MMM, HH:mm') : 'No date'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate text-[14px] font-medium">{m.title}</span>
              <StatusPill m={m} />
              {m.meeting?.categoryRef && <Pill tone="violet">{m.meeting.categoryRef.label}</Pill>}
              {m.meeting?.mode && (
                <Pill tone="neutral">{m.meeting.mode === 'virtual' ? 'Virtual' : 'In person'}</Pill>
              )}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
              <span className="sm:hidden">
                {m.dueAt ? format(new Date(m.dueAt), 'd MMM, HH:mm') : 'No date'}
              </span>
              {showClient && <span className="font-medium">{m.client.name}</span>}
              {m.spoc && <span>with {fullName(m.spoc)}</span>}
              <span className="inline-flex items-center gap-1">
                <UserAvatar person={m.assignee} size="xs" /> {fullName(m.assignee)}
              </span>
              {!!m.meeting?.attendeeCount && (
                <span className="inline-flex items-center gap-1">
                  <Users aria-hidden className="size-3" /> {m.meeting.attendeeCount}
                </span>
              )}
              {!!m.meeting?._count.files && (
                <span className="inline-flex items-center gap-1">
                  <Paperclip aria-hidden className="size-3" /> {m.meeting._count.files}
                </span>
              )}
              {revenue > 0 && (
                <span className="inline-flex items-center gap-0.5 font-medium text-success">
                  <IndianRupee aria-hidden className="size-3" />
                  {fmtInr(revenue).replace('₹', '')}
                </span>
              )}
            </span>
          </span>
        </button>
      </h3>

      {/* the form, right here — not a sheet over the top of everything */}
      {open && (
        <div className="px-2 pt-1 pb-3 sm:px-3">
          <MeetingForm
            id={formId}
            labelledBy={rowId}
            target={{ clientId: m.client.id, taskId: m.id, clientName: m.client.name }}
            onClose={onToggle}
          />
        </div>
      )}

      {showClient && (
        <p className="sr-only">
          <Link href={`/clients/${m.client.id}`}>Open {m.client.name}</Link>
        </p>
      )}
    </li>
  );
}

export function MeetingRows({
  rows,
  loading,
  showClient = true,
  groupByDay,
  empty,
  openTaskId,
  onOpenChange,
}: MeetingRowsProps) {
  const [ownOpen, setOwnOpen] = useState<string | null>(null);
  const open = openTaskId !== undefined ? openTaskId : ownOpen;
  const buttons = useRef(new Map<string, HTMLButtonElement | null>());

  const toggle = useCallback(
    (id: string) => {
      const next = open === id ? null : id;
      if (openTaskId !== undefined) onOpenChange?.(next);
      else setOwnOpen(next);
      // closing: the keyboard goes back to the row you were on
      if (!next) requestAnimationFrame(() => buttons.current.get(id)?.focus());
    },
    [open, openTaskId, onOpenChange]
  );

  if (loading)
    return (
      <p className="px-3 py-8 text-center text-sm text-muted-foreground" role="status">
        Loading meetings…
      </p>
    );
  if (!rows.length) return <>{empty}</>;

  // day headings, computed in one pass (the rows arrive already sorted)
  const groups: { key: string; title: string; items: MeetingListItem[] }[] = [];
  for (const m of rows) {
    const key = groupByDay && m.dueAt ? format(new Date(m.dueAt), 'yyyy-MM-dd') : 'all';
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(m);
    else groups.push({ key, title: dayTitle(m.dueAt), items: [m] });
  }

  return (
    <>
      {groups.map(g => (
        <section key={g.key} aria-label={groupByDay ? g.title : undefined}>
          {groupByDay && (
            <h2
              className={cn(
                'sticky top-0 z-1 border-b bg-surface px-3 py-1.5 text-[12px] font-semibold',
                g.title === 'Today' && 'text-primary'
              )}
            >
              {g.title}
              <span className="ml-2 font-normal text-muted-foreground">
                {g.items.length} meeting{g.items.length === 1 ? '' : 's'}
              </span>
            </h2>
          )}
          <ul className="divide-y">
            {g.items.map(m => (
              <Row
                key={m.id}
                m={m}
                showClient={showClient}
                open={open === m.id}
                onToggle={() => toggle(m.id)}
                buttonRef={el => {
                  if (el) buttons.current.set(m.id, el);
                  else buttons.current.delete(m.id);
                }}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** the empty state every meetings list shows, so the wording is the same everywhere */
export function NoMeetings({ what, action }: { what: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
      <CalendarClock aria-hidden className="size-7 text-muted-foreground/60" />
      <p className="text-sm font-medium">{what}</p>
      {action}
    </div>
  );
}
