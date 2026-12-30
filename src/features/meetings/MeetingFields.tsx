// File: MeetingFields.tsx
// Path: src/features/meetings/MeetingFields.tsx
//
// The meeting's fields, as TABS rather than one long scroll (10 Dec 2026). Stacked, the eight
// parts of a CASPA meeting are about three screens of scrolling, and the two you actually need
// — what was agreed, and what it earned — are at the bottom. As tabs each part is one short
// screen, the tab strip says what a meeting even holds, and a dot marks the tabs with
// something in them so you can see what is filled in without opening each one.
//
// The same fields serve a new meeting and an existing one, so there is one copy of them.
//
// The fields sit in a FormCanvas: a centred column with a cap on its width, and bigger controls
// and type inside it. Run a row of fields the whole width of a wide screen and the eye has to
// travel back for every one of them — comfortable to fill in beats using all the pixels.

'use client';

import { Camera, FileUp, Loader2, MapPin, Paperclip, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Field } from '@/components/forms/fields';
import { FormCanvas, FormHeading } from '@/components/forms/FormCanvas';
import { InlineEmpty } from '@/components/common/SubSection';
import { Combobox } from '@/components/pickers/Combobox';
import { MultiCombobox } from '@/components/pickers/MultiCombobox';
import { UserMultiPicker, UserPicker } from '@/components/pickers/pickers';
import { fmtDateTime, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MeetingDetail, MeetingFileKind, MeetingOptions } from '@/types/meetings';
import type { Spoc } from '@/types/crm';
import { SpocPicker } from './SpocPicker';
import type { MeetingFormState } from './meetingForm';

export const FILE_LABEL: Record<MeetingFileKind, string> = {
  MOM: 'Minutes (MOM)',
  RFP: 'RFP / EOI / tender',
  PROPOSAL: 'Proposal',
  MOU: 'Signed MOU',
  CREDIT_LETTER: 'Credit letter',
  SALES_PITCH: 'Sales pitch',
  VISIT_PHOTO: 'Visit photo',
};

const opts = (xs: readonly string[], label?: (x: string) => string) =>
  xs.map(x => ({ value: x, label: label ? label(x) : x }));

/** a filled tab gets a dot, so the strip shows what is already in the meeting */
function Tab({ value, label, filled }: { value: string; label: string; filled?: boolean }) {
  return (
    <TabsTrigger value={value} className="gap-1.5">
      {label}
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full', filled ? 'bg-primary' : 'bg-transparent')}
      />
      {filled && <span className="sr-only">(has details)</span>}
    </TabsTrigger>
  );
}

export function MeetingFields({
  form,
  set,
  options,
  spocLabel,
  onPickSpoc,
  lockClient,
  clientId,
  meeting,
  files,
  locating,
  onLocate,
}: {
  form: MeetingFormState;
  set: <K extends keyof MeetingFormState>(k: K, v: MeetingFormState[K]) => void;
  options: MeetingOptions;
  spocLabel?: string;
  onPickSpoc: (s: Spoc | null) => void;
  /** a client's own page already knows the client — only its people are offered */
  lockClient?: boolean;
  clientId?: string;
  meeting?: MeetingDetail | null;
  /** files only exist once the meeting does */
  files?: {
    onPick: (kind: MeetingFileKind) => void;
    onRemove: (id: string) => void;
    onOpen: (id: string) => void;
    busy: boolean;
    pending: MeetingFileKind | null;
    /** the in-person check-in: front camera + location in one tap (14 Dec review) */
    onSelfie?: () => void;
  };
  locating?: boolean;
  onLocate?: () => void;
}) {
  const has = {
    minutes: form.minutes.some(x => x.trim()),
    proposal: !!(form.proposalStatus || form.proposalAmount || form.revenue || form.proposalDate),
    mou: !!(
      form.mouShared ||
      form.mouStartDate ||
      form.semesters.length ||
      form.courses.length ||
      form.studentCount
    ),
    files: !!meeting?.files?.length,
    visit: !!(form.visitAddress || form.visitLat || form.notes),
  };

  return (
    <Tabs defaultValue="meeting">
      <TabsList className="mx-auto w-full max-w-[880px] justify-start overflow-x-auto">
        <Tab value="meeting" label="Meeting" />
        <Tab value="minutes" label="Minutes" filled={has.minutes} />
        <Tab value="proposal" label="Proposal" filled={has.proposal} />
        <Tab value="mou" label="Programme" filled={has.mou} />
        {files && <Tab value="files" label="Files" filled={has.files} />}
        <Tab value="visit" label="Visit & notes" filled={has.visit} />
      </TabsList>

      {/* ── who, when, what about ─────────────────────────────────────────── */}
      <TabsContent value="meeting" className="pt-4">
        <FormCanvas width="wide" className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Who are you meeting?"
            htmlFor="mf-spoc"
            required
            className="sm:col-span-2"
            hint={
              form.clientName
                ? `at ${form.clientName}`
                : lockClient
                  ? undefined
                  : 'The client is filled in from the person you pick'
            }
          >
            <SpocPicker
              id="mf-spoc"
              value={form.spocId}
              selectedLabel={spocLabel}
              clientId={lockClient ? clientId : undefined}
              onChange={onPickSpoc}
            />
          </Field>
          <Field label="What is it about?" htmlFor="mf-title" required className="sm:col-span-2">
            <Input
              id="mf-title"
              value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="Intro call, proposal walkthrough…"
            />
          </Field>
          <Field label="Date & time" htmlFor="mf-when">
            <Input
              id="mf-when"
              type="datetime-local"
              value={form.when}
              onChange={e => set('when', e.target.value)}
            />
          </Field>
          <Field label="Mode" htmlFor="mf-mode">
            <Combobox
              id="mf-mode"
              value={form.mode}
              onChange={v => set('mode', v)}
              options={opts(options.modes, m => (m === 'virtual' ? 'Virtual' : 'In person'))}
              clearable
            />
          </Field>
          {form.mode && (
            <Field
              label={form.mode === 'virtual' ? 'Meeting link' : 'Where'}
              htmlFor="mf-link"
              className="sm:col-span-2"
            >
              <Input
                id="mf-link"
                value={form.link}
                onChange={e => set('link', e.target.value)}
                placeholder={
                  form.mode === 'virtual'
                    ? 'https://… (or add it later)'
                    : 'The address, if it isn’t their usual office'
                }
              />
            </Field>
          )}
          <Field label="Category" htmlFor="mf-cat" hint="Admin → Lookups owns this list">
            <Combobox
              id="mf-cat"
              value={form.categoryId}
              onChange={v => set('categoryId', v)}
              options={options.categories.map(c => ({ value: c.id, label: c.label }))}
              clearable
              placeholder="What it is about"
            />
          </Field>
          <Field label="Status" htmlFor="mf-status">
            <Combobox
              id="mf-status"
              value={form.meetingStatus}
              onChange={v => set('meetingStatus', v)}
              options={opts(options.statuses)}
            />
          </Field>

          <div className="sm:col-span-2">
            <FormHeading>Who was there</FormHeading>
          </div>
          <Field label="How many attended" htmlFor="mf-count">
            <Input
              id="mf-count"
              inputMode="numeric"
              value={form.attendeeCount}
              onChange={e => set('attendeeCount', e.target.value)}
            />
          </Field>
          <Field label="From our side" htmlFor="mf-ours">
            <UserMultiPicker
              id="mf-ours"
              purpose="assign"
              value={form.sfjAttendeeIds}
              onChange={ids => set('sfjAttendeeIds', ids)}
              placeholder="Our people in the room"
            />
          </Field>
          <Field label="Names (client side)" htmlFor="mf-names">
            <Input
              id="mf-names"
              value={form.clientNames}
              onChange={e => set('clientNames', e.target.value)}
              placeholder="Comma separated"
            />
          </Field>
          <Field label="Emails (client side)" htmlFor="mf-emails">
            <Input
              id="mf-emails"
              value={form.clientEmails}
              onChange={e => set('clientEmails', e.target.value)}
              placeholder="Comma separated"
            />
          </Field>
        </FormCanvas>
      </TabsContent>

      {/* ── minutes ───────────────────────────────────────────────────────── */}
      <TabsContent value="minutes" className="pt-4">
        <FormCanvas className="space-y-3">
          <p className="text-xs text-muted-foreground">
            What was said and agreed. The first box becomes the closing note on the task.
          </p>
          {form.minutes.map((v, i) => (
            <Field key={i} label={`Minutes ${i + 1}`} htmlFor={`mf-min-${i}`}>
              <Textarea
                id={`mf-min-${i}`}
                rows={i === 0 ? 5 : 3}
                value={v}
                onChange={e =>
                  set(
                    'minutes',
                    form.minutes.map((x, j) => (j === i ? e.target.value : x))
                  )
                }
              />
            </Field>
          ))}
        </FormCanvas>
      </TabsContent>

      {/* ── proposal & revenue ────────────────────────────────────────────── */}
      <TabsContent value="proposal" className="pt-4">
        <FormCanvas width="wide" className="grid gap-4 sm:grid-cols-2">
          <Field label="Proposal status" htmlFor="mf-ps">
            <Combobox
              id="mf-ps"
              value={form.proposalStatus}
              onChange={v => set('proposalStatus', v)}
              options={opts(options.proposalStatuses, s => s.replace('Proposal ', ''))}
              clearable
            />
          </Field>
          <Field label="Proposal date" htmlFor="mf-pd">
            <Input
              id="mf-pd"
              type="date"
              value={form.proposalDate}
              onChange={e => set('proposalDate', e.target.value)}
            />
          </Field>
          <Field label="Proposal amount (₹)" htmlFor="mf-pa">
            <Input
              id="mf-pa"
              inputMode="decimal"
              value={form.proposalAmount}
              onChange={e => set('proposalAmount', e.target.value)}
            />
          </Field>
          <Field label="Tentative date" htmlFor="mf-td">
            <Input
              id="mf-td"
              type="date"
              value={form.tentativeDate}
              onChange={e => set('tentativeDate', e.target.value)}
            />
          </Field>
          <Field label="Our sales SPOC" htmlFor="mf-sales">
            <UserPicker
              id="mf-sales"
              purpose="assign"
              value={form.salesUserId}
              onChange={v => set('salesUserId', v)}
              selectedLabel={meeting?.salesUser ? fullName(meeting.salesUser) : undefined}
              clearable
            />
          </Field>
          <Field
            label="Revenue generated (₹)"
            htmlFor="mf-rev"
            hint="A number, so it adds up on reports and key accounts"
          >
            <Input
              id="mf-rev"
              inputMode="decimal"
              value={form.revenue}
              onChange={e => set('revenue', e.target.value)}
            />
          </Field>
        </FormCanvas>
      </TabsContent>

      {/* ── MOU programme ─────────────────────────────────────────────────── */}
      <TabsContent value="mou" className="pt-4">
        <FormCanvas width="wide" className="grid gap-4 sm:grid-cols-2">
          <div className="flex h-9 items-center gap-2 sm:col-span-2">
            <Switch
              id="mf-mou"
              checked={form.mouShared}
              onCheckedChange={v => set('mouShared', v)}
            />
            <label htmlFor="mf-mou" className="text-[14px] font-medium">
              An MOU has been shared with them
            </label>
          </div>
          <Field label="Credit signed date" htmlFor="mf-cs">
            <Input
              id="mf-cs"
              type="date"
              value={form.creditSignedDate}
              onChange={e => set('creditSignedDate', e.target.value)}
            />
          </Field>
          <Field label="Student count" htmlFor="mf-sc">
            <Input
              id="mf-sc"
              inputMode="numeric"
              value={form.studentCount}
              onChange={e => set('studentCount', e.target.value)}
            />
          </Field>
          <Field label="Programme start" htmlFor="mf-ms">
            <Input
              id="mf-ms"
              type="date"
              value={form.mouStartDate}
              onChange={e => set('mouStartDate', e.target.value)}
            />
          </Field>
          <Field label="Programme end" htmlFor="mf-me">
            <Input
              id="mf-me"
              type="date"
              value={form.mouEndDate}
              onChange={e => set('mouEndDate', e.target.value)}
            />
          </Field>
          <Field label="Semesters" htmlFor="mf-sem">
            <MultiCombobox
              id="mf-sem"
              value={form.semesters}
              onChange={v => set('semesters', v)}
              options={opts(options.semesters, s => `Semester ${s}`)}
            />
          </Field>
          <Field label="Credits" htmlFor="mf-cr">
            <MultiCombobox
              id="mf-cr"
              value={form.credits}
              onChange={v => set('credits', v)}
              options={opts(options.credits)}
            />
          </Field>
          <Field label="Courses" htmlFor="mf-co" className="sm:col-span-2">
            <MultiCombobox
              id="mf-co"
              value={form.courses}
              onChange={v => set('courses', v)}
              options={opts(options.courses)}
              maxChips={6}
            />
          </Field>
        </FormCanvas>
      </TabsContent>

      {/* ── files ─────────────────────────────────────────────────────────── */}
      {files && (
        <TabsContent value="files" className="pt-4">
          <FormCanvas className="space-y-2">
            {meeting?.files?.length ? (
              <ul className="divide-y rounded-lg border">
                {meeting.files.map(f => (
                  <li key={f.id} className="flex items-center gap-2 px-3 py-2">
                    <Paperclip aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left text-[13px] hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      onClick={() => files.onOpen(f.id)}
                    >
                      {f.fileName}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {FILE_LABEL[f.kind] ?? f.kind} · {fmtDateTime(f.createdAt)}
                      </span>
                    </button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${f.fileName}`}
                      onClick={() => files.onRemove(f.id)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <InlineEmpty>No files on this meeting yet</InlineEmpty>
            )}
            <div className="flex flex-wrap gap-1.5">
              {options.fileKinds.map(k => (
                <Button
                  key={k}
                  size="sm"
                  variant="outline"
                  disabled={files.busy}
                  onClick={() => files.onPick(k)}
                >
                  {files.busy && files.pending === k ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <FileUp />
                  )}
                  {FILE_LABEL[k]}
                </Button>
              ))}
            </div>
          </FormCanvas>
        </TabsContent>
      )}

      {/* ── visit & notes ─────────────────────────────────────────────────── */}
      <TabsContent value="visit" className="pt-4">
        <FormCanvas width="wide" className="grid gap-4 sm:grid-cols-2">
          {/* the in-person check-in (14 Dec review): one tap takes the selfie AND stamps the
              location, so a visit cannot be logged from the wrong place after the fact */}
          {files?.onSelfie && (
            <div className="rounded-lg border border-dashed bg-muted/30 p-3 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">In-person check-in</p>
                  <p className="text-xs text-muted-foreground">
                    Take a selfie at the meeting — your location is captured with it.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={files.busy || locating}
                  onClick={files.onSelfie}
                >
                  {files.busy || locating ? <Loader2 className="animate-spin" /> : <Camera />}
                  Take selfie &amp; location
                </Button>
              </div>
              {(form.visitLat || form.visitLng) && (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-success">
                  <MapPin className="size-3" /> Location stamped · {form.visitLat}, {form.visitLng}
                </p>
              )}
            </div>
          )}
          <Field label="Where you met them" htmlFor="mf-addr" className="sm:col-span-2">
            <Textarea
              id="mf-addr"
              rows={2}
              value={form.visitAddress}
              onChange={e => set('visitAddress', e.target.value)}
            />
          </Field>
          <Field label="Pincode" htmlFor="mf-pin">
            <Input
              id="mf-pin"
              value={form.visitPincode}
              onChange={e => set('visitPincode', e.target.value)}
            />
          </Field>
          <Field label="Latitude / longitude">
            <div className="flex gap-1.5">
              <Input
                value={form.visitLat}
                onChange={e => set('visitLat', e.target.value)}
                aria-label="Latitude"
                placeholder="Lat"
              />
              <Input
                value={form.visitLng}
                onChange={e => set('visitLng', e.target.value)}
                aria-label="Longitude"
                placeholder="Lng"
              />
              {onLocate && (
                <Button
                  size="icon"
                  variant="outline"
                  type="button"
                  aria-label="Use my location"
                  title="Use my location"
                  disabled={locating}
                  onClick={onLocate}
                >
                  {locating ? <Loader2 className="animate-spin" /> : <MapPin />}
                </Button>
              )}
            </div>
          </Field>
          <Field label="Notes" htmlFor="mf-notes" className="sm:col-span-2">
            <Textarea
              id="mf-notes"
              rows={3}
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
            />
          </Field>
        </FormCanvas>
      </TabsContent>
    </Tabs>
  );
}
