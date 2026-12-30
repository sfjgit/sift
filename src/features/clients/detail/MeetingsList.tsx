// File: MeetingsList.tsx
// Path: src/features/clients/detail/MeetingsList.tsx
//
// Every meeting with this client (CASPA "Existing Meetings"). Book one at the top and it opens
// straight away; open an existing one and it unfolds in place, under its own row — minutes,
// proposal, revenue, MOU, files and the lead's sign-off. None of that could be opened from the
// web at all before 10 Dec 2026.
//
// The rows, the badges and the form are MeetingRows / MeetingForm, the same ones the SPOC page
// and the Meetings page use, so there is one meeting list in the codebase rather than three.

'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadRecords } from '@/components/data-table/exporter';
import { MeetingRows, NoMeetings } from '@/features/meetings/MeetingRows';
import { NewMeetingForm } from '@/features/meetings/MeetingForm';
import { useMeetingList } from '@/features/meetings/queries';
import { usePermissions } from '@/features/auth/usePermissions';
import { fmtDateTime, fmtInr, fullName } from '@/lib/format';

export function MeetingsList({
  clientId,
  clientName,
  bookSignal,
}: {
  clientId: string;
  clientName: string;
  /** bumped by the page's Log / add bar → "Meeting": opens the booking form here */
  bookSignal?: number;
}) {
  const { can, isSuperAdmin } = usePermissions();
  // opened from the bar while this section was closed → it mounts with the signal already set
  const [booking, setBooking] = useState(() => (bookSignal ?? 0) > 0);
  // the page's Log / add bar → "Meeting" opens booking right here (the one place to book)
  const [seenSignal, setSeenSignal] = useState(bookSignal ?? 0);
  if ((bookSignal ?? 0) !== seenSignal) {
    setSeenSignal(bookSignal ?? 0);
    if (bookSignal) setBooking(true);
  }
  const [open, setOpen] = useState<string | null>(null);

  const q = useMeetingList(
    useMemo(
      () => ({
        clientId,
        bucket: 'all' as const,
        limit: 200,
        sortBy: 'dueAt' as const,
        sortDir: 'desc' as const,
      }),
      [clientId]
    )
  );
  const meetings = useMemo(() => q.data ?? [], [q.data]);
  const canBook = can('client_notes.create');

  const exportAll = () =>
    void downloadRecords(
      meetings.map(m => ({
        When: m.dueAt ? fmtDateTime(m.dueAt) : '',
        SPOC: m.spoc ? fullName(m.spoc) : '',
        Agenda: m.title,
        Category: m.meeting?.categoryRef?.label ?? '',
        With: fullName(m.assignee),
        Status: m.meeting?.meetingStatus ?? (m.status === 'DONE' ? 'Held' : 'Planned'),
        Approval: m.meeting?.approvalStatus ?? '',
        Revenue: m.meeting?.revenueAmountRs ? fmtInr(m.meeting.revenueAmountRs) : '',
        Proposal: m.meeting?.proposalAmountRs ? fmtInr(m.meeting.proposalAmountRs) : '',
        Minutes: m.closeNote ?? '',
      })),
      `${clientName}-meetings`.replace(/[^\w-]+/g, '-'),
      'xlsx'
    );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {meetings.length
            ? `${meetings.length} meeting${meetings.length === 1 ? '' : 's'} — open one for its minutes, proposal and files`
            : 'No meetings yet.'}
        </p>
        <span className="flex gap-2">
          {isSuperAdmin && meetings.length > 0 && (
            <Button size="sm" variant="outline" onClick={exportAll}>
              Export to Excel
            </Button>
          )}
          {canBook && !booking && (
            <Button size="sm" onClick={() => setBooking(true)}>
              <Plus /> New meeting
            </Button>
          )}
        </span>
      </div>

      {booking && (
        <NewMeetingForm
          clientId={clientId}
          clientName={clientName}
          onClose={() => setBooking(false)}
          onCreated={r => {
            setBooking(false);
            setOpen(r.taskId);
          }}
        />
      )}

      <div className="crm-box overflow-hidden">
        <MeetingRows
          rows={meetings}
          loading={q.isLoading}
          showClient={false}
          openTaskId={open}
          onOpenChange={setOpen}
          empty={
            <NoMeetings
              what="No meetings with this client yet"
              action={
                canBook && (
                  <Button size="sm" variant="outline" onClick={() => setBooking(true)}>
                    <Plus /> Book the first one
                  </Button>
                )
              }
            />
          }
        />
      </div>
    </div>
  );
}
