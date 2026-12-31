// File: page.tsx
// Path: src/app/(app)/meetings/page.tsx
//
// Meetings across every client (10 Dec 2026) — the page the web did not have. Until now a
// meeting could only be found by opening the client it belonged to, so nobody could answer
// "what is on this week" or "what is waiting on me" without going client by client.
//
//   List      upcoming / past, grouped by day, filtered by owner and business unit
//   Calendar  a month at a time; click a day to narrow the list, a chip to open the meeting
//   Approvals completed meetings waiting on a lead — the loop the phone app could start and
//             the web could not finish
//
// "New meeting" is on this page, not only on a client, and it is ONE step: the form that books
// the meeting is the meeting, so one save writes the whole thing.
// A meeting opens in place under its row (MeetingRows) — there is no sheet and no dialog.
// Reminders are in-app (useMeetingReminders): the browser has to be open, and the page says so
// rather than implying mail goes out.

'use client';

import { useMemo, useState } from 'react';
import { format, isSameDay } from 'date-fns';
import {
  BadgeCheck,
  BellRing,
  CalendarClock,
  CalendarDays,
  IndianRupee,
  List,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { tourTarget } from '@/features/tour/tour.constants';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { MeetingCalendar, monthRange } from '@/features/meetings/MeetingCalendar';
import { MeetingRows, NoMeetings } from '@/features/meetings/MeetingRows';
import { NewMeetingForm } from '@/features/meetings/MeetingForm';
import { useMeetingList, useMeetingStats } from '@/features/meetings/queries';
import { REMIND_BEFORE_MIN, askForNotifications } from '@/features/meetings/useMeetingReminders';
import { Kbd } from '@/components/ui/kbd';
import { useHotkey } from '@/hooks/useHotkey';
import { useMasters } from '@/hooks/queries';
import { usePermissions } from '@/features/auth/usePermissions';
import { useDebounce } from 'use-debounce';
import { fmtInr } from '@/lib/format';

type Bucket = 'upcoming' | 'past' | 'needs_approval';
type Owner = 'me' | 'team' | 'all';
type View = 'list' | 'calendar';

const BUCKETS: { value: Bucket; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'needs_approval', label: 'Needs approval' },
];
const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

function MeetingsPage() {
  const { can, isSuperAdmin } = usePermissions();
  const [bucket, setBucket] = useState<Bucket>('upcoming');
  // null = not chosen yet, so the probe below may widen for them
  const [ownerPick, setOwnerPick] = useState<Owner | null>(null);

  // Someone who books no meetings themselves — a lead, an admin — would land on "Mine" and read
  // Held 0 / ₹0 while the team's meetings sit one click away. Ask once, unfiltered and always for
  // "me", whether they have any at all, and start on Everyone if not.
  //
  // Derived, not set from an effect: setting owner inside an effect that watches the stats it
  // feeds is a cascading render. Probing "me" separately breaks the cycle, and with no filters set
  // it shares a cache entry with the stats below, so the common case costs no extra request.
  const ownProbe = useMeetingStats(useMemo(() => ({ owner: 'me' as const }), []));
  const ownsNothing =
    ownProbe.isSuccess &&
    !!ownProbe.data &&
    ownProbe.data.upcoming + ownProbe.data.held + ownProbe.data.needsApproval === 0;

  /** a choice always wins; a super admin starts on Everyone; otherwise the probe decides */
  const owner: Owner = ownerPick ?? (isSuperAdmin || ownsNothing ? 'all' : 'me');
  const setOwner = setOwnerPick;
  const [view, setView] = useState<View>('list');
  const [buId, setBuId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 250);
  const [month, setMonth] = useState(() => new Date());
  const [day, setDay] = useState<Date | null>(null);
  const [booking, setBooking] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const bus = useMasters('business-units').data ?? [];
  // the same key that starts a new client / SPOC, so "new" is one key everywhere
  useHotkey('n', () => setBooking(true), can('client_notes.create'));

  const params = useMemo(
    () => ({
      owner,
      search: search || undefined,
      businessUnitId: buId || undefined,
      // the calendar wants a whole month whatever the bucket is; the list wants the bucket
      ...(view === 'calendar'
        ? { ...monthRange(month), bucket: 'all' as const, limit: 500, sortDir: 'asc' as const }
        : {
            bucket,
            limit: 100,
            sortBy: 'dueAt' as const,
            sortDir: bucket === 'past' ? ('desc' as const) : ('asc' as const),
          }),
    }),
    [owner, search, buId, view, month, bucket]
  );

  const list = useMeetingList(params);
  const stats = useMeetingStats(
    useMemo(() => ({ owner, businessUnitId: buId || undefined }), [owner, buId])
  );

  const rows = useMemo(() => list.data ?? [], [list.data]);
  const shown = useMemo(
    () => (day ? rows.filter(m => m.dueAt && isSameDay(new Date(m.dueAt), day)) : rows),
    [rows, day]
  );
  const s = stats.data;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="Every meeting you may see — book one here and fill it in on the spot.">
            Meetings
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            A reminder comes {REMIND_BEFORE_MIN} minutes before a meeting: in your bell, and as a
            pop-up while the CRM is open in a tab.{' '}
            <button
              type="button"
              className="font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onClick={() => void askForNotifications()}
            >
              Allow desktop notifications
            </button>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {can('client_notes.create') && !booking && (
            <Button size="sm" onClick={() => setBooking(true)} {...tourTarget('meetings-new')}>
              <Plus /> New<span className="max-sm:hidden"> meeting</span>
              <Kbd className="ml-1 border-white/20 bg-white/15 text-primary-foreground max-md:hidden">
                N
              </Kbd>
            </Button>
          )}
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List', icon: List },
              { value: 'calendar', label: 'Calendar', icon: CalendarDays },
            ]}
          />
        </div>
      </div>

      {booking && (
        <NewMeetingForm
          onClose={() => setBooking(false)}
          onCreated={r => {
            setBooking(false);
            // it is already saved — just show it where it now lives
            setBucket('upcoming');
            setView('list');
            setDay(null);
            setOpen(r.taskId);
          }}
        />
      )}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          compact
          label="Upcoming"
          value={s?.upcoming}
          icon={CalendarClock}
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="This week"
          value={s?.thisWeek}
          icon={BellRing}
          accent="info"
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="Held"
          value={s?.held}
          icon={Users}
          accent="success"
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="Needs approval"
          value={s?.needsApproval}
          icon={BadgeCheck}
          accent="warning"
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="Revenue booked"
          value={s ? fmtInr(s.revenueRs) : undefined}
          hint={s && Number(s.proposalRs) > 0 ? `${fmtInr(s.proposalRs)} proposed` : undefined}
          icon={IndianRupee}
          accent="violet"
          loading={stats.isLoading}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        {view === 'list' && <Segmented value={bucket} onChange={setBucket} options={BUCKETS} />}
        <div className="relative min-w-48 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Search meeting, client or SPOC…"
            aria-label="Search meetings"
            className="h-9 pl-8"
          />
        </div>
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-44"
        />
      </div>

      {view === 'calendar' && (
        <MeetingCalendar
          month={month}
          onMonthChange={m => {
            setMonth(m);
            setDay(null);
          }}
          meetings={rows}
          selected={day}
          onSelect={setDay}
          onOpen={m => {
            setDay(m.dueAt ? new Date(m.dueAt) : null);
            setOpen(m.id);
          }}
          loading={list.isFetching}
        />
      )}

      {(view === 'list' || day) && (
        <div className="crm-box overflow-hidden">
          {day && (
            <div className="flex items-center justify-between border-b bg-surface px-3 py-2 text-[13px] font-semibold">
              {format(day, 'EEEE, d MMMM yyyy')}
              <Button size="xs" variant="ghost" onClick={() => setDay(null)}>
                Show the whole month
              </Button>
            </div>
          )}
          <MeetingRows
            rows={shown}
            loading={list.isLoading}
            groupByDay={!day}
            openTaskId={open}
            onOpenChange={setOpen}
            empty={
              <NoMeetings
                what={
                  bucket === 'needs_approval'
                    ? 'Nothing waiting for approval'
                    : bucket === 'past'
                      ? 'No meetings held yet'
                      : 'No meetings coming up'
                }
                action={
                  can('client_notes.create') && (
                    <Button size="sm" variant="outline" onClick={() => setBooking(true)}>
                      <Plus /> Book a meeting
                    </Button>
                  )
                }
              />
            }
          />
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <MeetingsPage />
    </RequirePermission>
  );
}
