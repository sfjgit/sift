// File: SpocMeetings.tsx
// Path: src/features/meetings/SpocMeetings.tsx
//
// "Meetings & revenue" on a SPOC page (10 Dec 2026) — what this person is actually worth to us.
// Asked for as "revenue details and all kinds of stuff on client SPOCs".
//
// It is a ROLL-UP, not a new place to type numbers: every figure here is added up from the
// meetings held with this person, so there is one source of truth and nothing to keep in step.
// That only works because meeting revenue stopped being free text on 10 Dec 2026 — the field
// used to hold "5 lakhs", "5L" and "TBD" and could not be summed at all.
//
// A SPOC with no revenue is not an empty block: "nothing booked yet" is the useful answer.

'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CalendarClock, FileText, IndianRupee, Plus, TrendingUp } from 'lucide-react';
import { fmtInr } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/features/auth/usePermissions';
import { MeetingRows, NoMeetings } from './MeetingRows';
import { NewMeetingForm } from './MeetingForm';
import { useMeetingList } from './queries';

/** a proposal that is lost or already completed is not still on the table */
const outstanding = (status: string | null) => !!status && !/lost|completed/i.test(status);

function Figure({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: typeof IndianRupee;
  tone?: 'success' | 'violet';
}) {
  return (
    <div className="rounded-lg border bg-surface/60 px-3 py-2">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </p>
      <p
        className={cn(
          'mt-0.5 text-[17px] font-semibold tabular',
          tone === 'success' && 'text-success',
          tone === 'violet' && 'text-chart-1'
        )}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SpocMeetings({
  spocId,
  spocName,
  clientId,
  clientName,
  bookSignal,
}: {
  spocId: string;
  /** bumped by the page's Log / add bar → "Meeting": opens the booking form here */
  bookSignal?: number;
  /** shown in the picker, which is already answered on this page */
  spocName?: string;
  clientId: string;
  clientName?: string;
}) {
  const { can } = usePermissions();
  const [open, setOpen] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  // the page's Log / add bar → "Meeting" opens booking right here (the one place to book)
  const [seenSignal, setSeenSignal] = useState(bookSignal ?? 0);
  if ((bookSignal ?? 0) !== seenSignal) {
    setSeenSignal(bookSignal ?? 0);
    if (bookSignal) setBooking(true);
  }
  const q = useMeetingList(
    useMemo(
      () => ({
        spocId,
        bucket: 'all' as const,
        limit: 100,
        sortBy: 'dueAt' as const,
        sortDir: 'desc' as const,
      }),
      [spocId]
    )
  );
  const rows = useMemo(() => q.data ?? [], [q.data]);
  // read the clock once, outside the sum — the rollup has to be a pure function of the rows
  const [now] = useState(() => Date.now());

  const totals = useMemo(() => {
    let revenue = 0;
    let proposals = 0;
    let held = 0;
    let upcoming = 0;
    let awaiting = 0;
    let lastHeld: string | null = null;
    let next: string | null = null;
    for (const m of rows) {
      revenue += Number(m.meeting?.revenueAmountRs ?? 0);
      if (m.meeting?.proposalAmountRs && outstanding(m.meeting.proposalStatus))
        proposals += Number(m.meeting.proposalAmountRs);
      if (m.meeting?.approvalStatus === 'PENDING') awaiting += 1;
      if (m.status === 'DONE') {
        held += 1;
        if (m.dueAt && (!lastHeld || m.dueAt > lastHeld)) lastHeld = m.dueAt;
      } else if (m.dueAt && new Date(m.dueAt).getTime() >= now) {
        upcoming += 1;
        if (!next || m.dueAt < next) next = m.dueAt;
      }
    }
    return { revenue, proposals, held, upcoming, awaiting, lastHeld, next };
  }, [rows, now]);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Figure
          label="Revenue booked"
          value={totals.revenue > 0 ? fmtInr(totals.revenue) : '—'}
          hint={totals.revenue > 0 ? 'added up from their meetings' : 'nothing booked yet'}
          icon={IndianRupee}
          tone={totals.revenue > 0 ? 'success' : undefined}
        />
        <Figure
          label="Proposals out"
          value={totals.proposals > 0 ? fmtInr(totals.proposals) : '—'}
          hint={totals.proposals > 0 ? 'not yet won or lost' : 'none open'}
          icon={FileText}
          tone={totals.proposals > 0 ? 'violet' : undefined}
        />
        <Figure
          label="Meetings held"
          value={totals.held}
          hint={
            totals.lastHeld ? `last ${format(new Date(totals.lastHeld), 'd MMM yyyy')}` : 'none yet'
          }
          icon={TrendingUp}
        />
        <Figure
          label="Coming up"
          value={totals.upcoming}
          hint={totals.next ? format(new Date(totals.next), 'd MMM, HH:mm') : 'nothing booked'}
          icon={CalendarClock}
        />
      </div>

      {totals.awaiting > 0 && (
        <p className="rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-[13px]">
          {totals.awaiting} meeting{totals.awaiting === 1 ? '' : 's'} with this person{' '}
          {totals.awaiting === 1 ? 'is' : 'are'} waiting for a lead&apos;s approval.
        </p>
      )}

      {can('client_notes.create') &&
        (booking ? (
          <NewMeetingForm
            clientId={clientId}
            clientName={clientName}
            spocId={spocId}
            spocLabel={spocName}
            onClose={() => setBooking(false)}
            onCreated={r => {
              setBooking(false);
              setOpen(r.taskId);
            }}
          />
        ) : (
          <Button size="sm" variant="outline" onClick={() => setBooking(true)}>
            <Plus /> New meeting
          </Button>
        ))}

      <div className="crm-box overflow-hidden">
        <MeetingRows
          rows={rows}
          loading={q.isLoading}
          showClient={false}
          openTaskId={open}
          onOpenChange={setOpen}
          empty={<NoMeetings what="No meetings with this person yet" />}
        />
      </div>
    </div>
  );
}
