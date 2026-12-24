// File: ScheduleFields.tsx
// Path: src/features/meetings/ScheduleFields.tsx
//
// Booking a meeting — the short form (25 Dec 2026, user: "ours is confusing and cluttered").
// Only what a meeting needs BEFORE it happens, in the order a sales person thinks of it:
//
//   Who   → the SPOC (the client follows)                    required
//   When  → date + time (no silent default)                  required
//   How   → virtual or in person; link / place if known      mode required
//           (the place goes in `link` = "where to join"; visitAddress stays the check-in)
//   About → a line, and the category if you like             line required
//   Who's joining → us (you, by default) and them            optional
//
// What is required follows CASPA's own data (tbl_spoc_meeting, 3,089 meetings): SPOC and
// time 100 %, date 96 %, mode 91 % filled; a link only on 6 % of virtual ones — so the link is
// "if you have it". Minutes, proposal, programme and the visit come after the meeting, in the
// full form (MeetingFields), which is what "Log one that happened" and an open meeting use.

'use client';

import { MapPin, Video } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/forms/fields';
import { Combobox } from '@/components/pickers/Combobox';
import { UserMultiPicker } from '@/components/pickers/pickers';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import type { MeetingOptions } from '@/types/meetings';
import type { Spoc } from '@/types/crm';
import { SpocPicker } from './SpocPicker';
import type { MeetingFormState } from './meetingForm';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** `when` is "YYYY-MM-DDTHH:mm"; while booking either half may still be empty */
export const splitWhen = (when: string) => ({
  date: /^\d{4}-\d{2}-\d{2}/.test(when) ? when.slice(0, 10) : '',
  time: /T\d{2}:\d{2}/.test(when) ? when.slice(when.indexOf('T') + 1, when.indexOf('T') + 6) : '',
});
export const joinWhen = (date: string, time: string) => (date || time ? `${date}T${time}` : '');

/** what still stops a booking, in words a person would use */
export function scheduleMissing(f: MeetingFormState): string[] {
  const { date, time } = splitWhen(f.when);
  return [
    !f.spocId && 'who you are meeting',
    !date && 'the date',
    !time && 'the time',
    !f.mode && 'virtual or in person',
    !f.title.trim() && 'what it is about',
  ].filter((x): x is string => !!x);
}

function dayChips() {
  const today = new Date();
  const plus = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };
  // next Monday (or the Monday after, if today is Monday)
  const mon = plus((8 - today.getDay()) % 7 || 7);
  return [
    { label: 'Today', value: ymd(today) },
    { label: 'Tomorrow', value: ymd(plus(1)) },
    { label: 'Next Monday', value: ymd(mon) },
  ];
}
const TIMES = ['10:00', '11:30', '14:00', '15:30', '17:00'];
const timeLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

function Chip({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'rounded-full border px-2.5 py-1 text-[12.5px] font-medium transition-colors',
        on
          ? 'border-primary bg-primary/10 text-primary'
          : 'bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
      )}
    >
      {children}
    </button>
  );
}

function Step({
  n,
  title,
  done,
  optional,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-x-4 gap-y-2 sm:grid-cols-[150px_minmax(0,1fr)]">
      <div className="flex items-center gap-2 sm:items-start sm:pt-1.5">
        <span
          className={cn(
            'grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
            done
              ? 'bg-emerald-600 text-white'
              : optional
                ? 'bg-muted text-muted-foreground'
                : 'bg-primary/15 text-primary'
          )}
          aria-hidden
        >
          {done ? '✓' : n}
        </span>
        <span className="text-[13.5px] font-semibold">
          {title}
          {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
        </span>
      </div>
      <div className="min-w-0 space-y-2">{children}</div>
    </section>
  );
}

export function ScheduleFields({
  form,
  set,
  options,
  spocLabel,
  onPickSpoc,
  lockClient,
  clientId,
  /** fields the assistant filled — marked so the person checks them */
  aiFilled,
}: {
  form: MeetingFormState;
  set: <K extends keyof MeetingFormState>(k: K, v: MeetingFormState[K]) => void;
  options: MeetingOptions;
  spocLabel?: string;
  onPickSpoc: (s: Spoc | null) => void;
  lockClient?: boolean;
  clientId?: string;
  aiFilled?: ReadonlySet<string>;
}) {
  const { date, time } = splitWhen(form.when);
  const { user } = useAuth();
  const me = user
    ? { [user.id]: `${user.firstName} ${user.lastName ?? ''}`.trim() + ' (you)' }
    : undefined;
  const ai = (k: string) =>
    aiFilled?.has(k) ? (
      <span className="ml-1.5 inline-block rounded bg-violet-500/10 px-1 py-px text-[10.5px] font-medium whitespace-nowrap text-violet-600">
        AI filled — check
      </span>
    ) : null;

  return (
    <div className="mx-auto max-w-[760px] space-y-5">
      <Step n={1} title="Who" done={!!form.spocId}>
        <SpocPicker
          id="ms-spoc"
          value={form.spocId}
          selectedLabel={spocLabel}
          clientId={lockClient ? clientId : undefined}
          onChange={onPickSpoc}
        />
        <p className="text-[12.5px] text-muted-foreground">
          {form.clientName
            ? `at ${form.clientName}`
            : 'Pick the person — the client fills itself in.'}
          {ai('spocId')}
        </p>
      </Step>

      <Step n={2} title="When" done={!!date && !!time}>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            aria-label="Date"
            value={date}
            onChange={e => set('when', joinWhen(e.target.value, time))}
            className={cn('w-44', !date && 'border-dashed')}
          />
          <Input
            type="time"
            aria-label="Time"
            value={time}
            onChange={e => set('when', joinWhen(date, e.target.value))}
            className={cn('w-32', !time && 'border-dashed')}
          />
          {ai('when')}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {dayChips().map(c => (
            <Chip
              key={c.label}
              on={date === c.value}
              onClick={() => set('when', joinWhen(c.value, time))}
            >
              {c.label}
            </Chip>
          ))}
          <span className="mx-1 w-px self-stretch bg-border" aria-hidden />
          {TIMES.map(t => (
            <Chip key={t} on={time === t} onClick={() => set('when', joinWhen(date, t))}>
              {timeLabel(t)}
            </Chip>
          ))}
        </div>
      </Step>

      <Step n={3} title="How" done={!!form.mode}>
        <div role="radiogroup" aria-label="Mode" className="grid grid-cols-2 gap-2 sm:max-w-md">
          {(
            [
              ['virtual', 'Virtual', 'Teams, Meet, Zoom, a call', Video],
              ['offline', 'In person', 'At their office or ours', MapPin],
            ] as const
          ).map(([v, label, sub, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={form.mode === v}
              onClick={() => set('mode', v)}
              className={cn(
                'flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors',
                form.mode === v
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'hover:border-primary/40'
              )}
            >
              <Icon
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  form.mode === v ? 'text-primary' : 'text-muted-foreground'
                )}
              />
              <span>
                <span className="block text-[13.5px] font-medium">{label}</span>
                <span className="block text-[12px] text-muted-foreground">{sub}</span>
              </span>
            </button>
          ))}
        </div>
        {ai('mode')}
        {form.mode === 'virtual' && (
          <Input
            aria-label="Meeting link"
            value={form.link}
            onChange={e => set('link', e.target.value)}
            placeholder="Meeting link — paste it now, or add it later"
          />
        )}
        {form.mode === 'offline' && (
          <Input
            aria-label="Where"
            value={form.link}
            onChange={e => set('link', e.target.value)}
            placeholder="Where — the address, if it isn't their usual office"
          />
        )}
      </Step>

      <Step n={4} title="About" done={!!form.title.trim()}>
        <Input
          aria-label="What is it about?"
          value={form.title}
          onChange={e => set('title', e.target.value)}
          placeholder="Intro call, proposal walkthrough…"
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-64">
            <Combobox
              id="ms-cat"
              value={form.categoryId}
              onChange={v => set('categoryId', v)}
              options={options.categories.map(c => ({ value: c.id, label: c.label }))}
              clearable
              placeholder="Category (optional)"
            />
          </div>
          {ai('title')}
        </div>
      </Step>

      <Step
        n={5}
        title="Who's joining"
        optional
        done={!!form.sfjAttendeeIds.length || !!form.clientNames.trim()}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="From our side" htmlFor="ms-ours">
            <UserMultiPicker
              id="ms-ours"
              purpose="assign"
              value={form.sfjAttendeeIds}
              onChange={ids => set('sfjAttendeeIds', ids)}
              placeholder="You, and who else"
              labels={me}
            />
          </Field>
          <Field label="From their side" htmlFor="ms-names">
            <Input
              id="ms-names"
              value={form.clientNames}
              onChange={e => set('clientNames', e.target.value)}
              placeholder="Names, comma separated"
            />
          </Field>
          <Field label="Their emails" htmlFor="ms-emails" className="sm:col-span-2">
            <Input
              id="ms-emails"
              value={form.clientEmails}
              onChange={e => set('clientEmails', e.target.value)}
              placeholder="For the invite — comma separated"
            />
          </Field>
        </div>
      </Step>
    </div>
  );
}
