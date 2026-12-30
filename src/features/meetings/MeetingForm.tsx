// File: MeetingForm.tsx
// Path: src/features/meetings/MeetingForm.tsx
//
// A meeting, open in place — no sheet, no dialog, and no two-step booking. `NewMeetingForm`
// writes the task and the meeting in ONE save (POST /meetings), so there is never a bare task
// sitting around because somebody stopped after step one; `MeetingForm` opens an existing one.
// Both render the same tabbed fields (MeetingFields), so there is one copy of them.
//
// SPOC first: a meeting is held with a person, and the client follows from whoever you pick.

'use client';

import { celebrate } from '@/lib/celebrate';
import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, ChevronUp, Loader2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/common/badges';
import { ErrorState, Spinner } from '@/components/common/states';
import { clientsApi } from '@/lib/api/endpoints';
import { fmtRelative, fullName } from '@/lib/format';
import type { MeetingFileKind } from '@/types/meetings';
import type { Spoc } from '@/types/crm';
import { MeetingFields } from './MeetingFields';
import { ScheduleFields, scheduleMissing } from './ScheduleFields';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';
import { blankMeeting, toBody, toForm, validate, type MeetingFormState } from './meetingForm';
import {
  useCreateMeeting,
  useDecideMeeting,
  useMeeting,
  useMeetingFiles,
  useMeetingOptions,
  useSaveMeeting,
} from './queries';

export interface MeetingTarget {
  clientId: string;
  taskId: string;
  clientName?: string;
}

/** the frame both forms sit in: one card, a sticky bar, Escape to leave */
function Panel({
  children,
  id,
  labelledBy,
  onClose,
  focusRef,
}: {
  children: React.ReactNode;
  id?: string;
  labelledBy?: string;
  onClose: () => void;
  focusRef: React.RefObject<HTMLElement | null>;
}) {
  return (
    <section
      ref={focusRef as React.RefObject<HTMLElement>}
      id={id}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
      className="rounded-xl border border-primary/30 bg-card shadow-card outline-none"
    >
      {children}
    </section>
  );
}

function Bar({
  title,
  badges,
  saving,
  saveLabel,
  onSave,
  onClose,
  subtitle,
}: {
  title: React.ReactNode;
  badges?: React.ReactNode;
  saving: boolean;
  saveLabel: string;
  onSave: () => void;
  onClose: () => void;
  subtitle?: React.ReactNode;
}) {
  return (
    <div className="sticky top-0 z-10 rounded-t-xl border-b bg-card/95 px-4 py-2.5 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[15px] font-semibold">
          <CalendarClock aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">{title}</span>
          {badges}
        </h3>
        {/* save is up here, so a form with tabs never needs scrolling to save */}
        <Button size="sm" onClick={onSave} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Check />}
          {saveLabel}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          <ChevronUp /> Close
        </Button>
      </div>
      {subtitle && <p className="pt-1 text-xs text-muted-foreground">{subtitle}</p>}
      <p aria-live="polite" className="sr-only">
        {saving ? 'Saving the meeting' : ''}
      </p>
    </div>
  );
}

/** browser geolocation — the web's answer to the phone's check-in */
function useLocate(set: (lat: string, lng: string) => void) {
  const [locating, setLocating] = useState(false);
  const locate = () => {
    if (!navigator.geolocation) return toast.error('This browser cannot share a location');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      p => {
        set(p.coords.latitude.toFixed(6), p.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => {
        toast.error('Could not get your location');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };
  return { locating, locate };
}

// ─────────────────────────────────────────────────────────────────────────────
// NEW — one save writes the task and the meeting together
// ─────────────────────────────────────────────────────────────────────────────

/** what the assistant understood — the person checks it and fills the rest (AiDock) */
export interface MeetingDraft extends Partial<MeetingFormState> {
  spocLabel?: string;
}

export function NewMeetingForm({
  clientId,
  clientName,
  spocId,
  spocLabel,
  onCreated,
  onClose,
  draft,
  aiAction,
}: {
  /** a client's or SPOC's own page already knows these */
  clientId?: string;
  clientName?: string;
  spocId?: string;
  spocLabel?: string;
  onCreated: (r: { taskId: string; clientId: string }) => void;
  onClose: () => void;
  /** filled by the assistant; a newer draft fills only what the person hasn't touched */
  draft?: MeetingDraft;
  /** saved from the assistant — tagged "by AI" in the recycle bin */
  aiAction?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const options = useMeetingOptions();
  const create = useCreateMeeting();
  const { user } = useAuth();
  // booking ahead is the everyday case; logging a past meeting needs the full form
  const [kind, setKind] = useState<'schedule' | 'log'>('schedule');
  const [form, setForm] = useState<MeetingFormState>(() => ({
    ...blankMeeting({ clientId, clientName, spocId }),
    // you are going, unless you say otherwise
    sfjAttendeeIds: user?.id ? [user.id] : [],
  }));
  const [picked, setPicked] = useState<string | undefined>(spocLabel);
  const touched = useRef(new Set<string>());
  const [aiFilled, setAiFilled] = useState<Set<string>>(new Set());
  const set = <K extends keyof MeetingFormState>(k: K, v: MeetingFormState[K]) => {
    touched.current.add(k);
    setAiFilled(a => (a.has(k) ? new Set([...a].filter(x => x !== k)) : a));
    setForm(p => ({ ...p, [k]: v }));
  };
  const { locating, locate } = useLocate((lat, lng) =>
    setForm(p => ({ ...p, visitLat: lat, visitLng: lng }))
  );

  // the assistant's draft (and each refinement: "make it 4 pm") — never over the person's own edits
  useEffect(() => {
    if (!draft) return;
    const { spocLabel: label, ...fields } = draft;
    const take = Object.entries(fields).filter(
      ([k, v]) => v !== undefined && v !== null && v !== '' && !touched.current.has(k)
    );
    if (!take.length && !label) return;
    setForm(p => ({ ...p, ...Object.fromEntries(take) }));
    setAiFilled(a => new Set([...a, ...take.map(([k]) => k)]));
    if (label && !touched.current.has('spocId')) setPicked(label);
  }, [draft]);

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  const missing = kind === 'schedule' ? scheduleMissing(form) : [];
  const submit = () => {
    if (missing.length) return toast.error(`Still needed: ${missing.join(', ')}`);
    const problem = validate(form);
    if (problem) return toast.error(problem);
    create.mutate(
      {
        ...toBody({
          ...form,
          meetingStatus: kind === 'schedule' ? 'Meeting Scheduled' : form.meetingStatus,
        }),
        clientId: form.clientId ?? undefined,
        ...(aiAction && { _ai: true }),
      },
      {
        onSuccess: r => {
          toast.success(
            kind === 'log' && form.meetingStatus === 'Completed'
              ? 'Meeting saved — sent to your lead for approval'
              : 'Meeting booked'
          );
          celebrate('meeting');
          onCreated({ taskId: r.taskId, clientId: r.clientId });
        },
      }
    );
  };

  if (options.isLoading || !options.data)
    return (
      <Panel onClose={onClose} focusRef={panel}>
        <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
          {options.error ? (
            <ErrorState error={options.error as Error} onRetry={() => void options.refetch()} />
          ) : (
            <>
              <Spinner /> Opening a new meeting…
            </>
          )}
        </div>
      </Panel>
    );

  const onPickSpoc = (s: Spoc | null) => {
    touched.current.add('spocId');
    setAiFilled(a => new Set([...a].filter(x => x !== 'spocId')));
    setPicked(s ? fullName(s) : undefined);
    setForm(p => ({
      ...p,
      spocId: s?.id ?? null,
      // the whole point of SPOC-first: the client is never typed
      clientId: s?.client?.id ?? clientId ?? null,
      clientName: s?.client?.name ?? clientName ?? '',
      // and a sensible title beats an empty box you have to think about
      ...(s && !p.title.trim() ? { title: `Meeting with ${fullName(s)}` } : null),
    }));
  };

  return (
    <Panel onClose={onClose} focusRef={panel}>
      <Bar
        title={kind === 'schedule' ? 'Schedule a meeting' : 'Log a meeting that happened'}
        saving={create.isPending}
        saveLabel={
          kind === 'schedule'
            ? 'Book meeting'
            : form.meetingStatus === 'Completed'
              ? 'Save & send'
              : 'Save meeting'
        }
        onSave={submit}
        onClose={onClose}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex overflow-hidden rounded-md border text-[12px]">
              {(
                [
                  ['schedule', 'Schedule'],
                  ['log', 'Log one that happened'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKind(k);
                    if (k === 'log' && form.meetingStatus === 'Meeting Scheduled')
                      setForm(p => ({ ...p, meetingStatus: 'Completed' }));
                  }}
                  className={cn(
                    'px-2.5 py-1 font-medium',
                    kind === k ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}
                >
                  {label}
                </button>
              ))}
            </span>
            {kind === 'schedule' &&
              (missing.length ? (
                <span className="text-amber-700">Still needed: {missing.join(' · ')}</span>
              ) : (
                <span className="text-emerald-700">Ready to book</span>
              ))}
          </span>
        }
      />
      <div className="px-4 py-4">
        {kind === 'schedule' ? (
          <ScheduleFields
            form={form}
            set={set}
            options={options.data}
            spocLabel={picked}
            lockClient={!!clientId}
            clientId={clientId}
            onPickSpoc={onPickSpoc}
            aiFilled={aiFilled}
          />
        ) : (
          <MeetingFields
            form={form}
            set={set}
            options={options.data}
            spocLabel={picked}
            lockClient={!!clientId}
            clientId={clientId}
            onPickSpoc={onPickSpoc}
            locating={locating}
            onLocate={locate}
          />
        )}
      </div>
    </Panel>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EXISTING
// ─────────────────────────────────────────────────────────────────────────────

export function MeetingForm({
  target,
  onClose,
  labelledBy,
  id,
}: {
  target: MeetingTarget;
  onClose: () => void;
  labelledBy?: string;
  id?: string;
}) {
  const { clientId, taskId } = target;
  const panel = useRef<HTMLElement>(null);
  const q = useMeeting(clientId, taskId);
  const save = useSaveMeeting(clientId, taskId);
  const decide = useDecideMeeting(clientId, taskId);
  const files = useMeetingFiles(clientId, taskId);
  const fileInput = useRef<HTMLInputElement>(null);
  const selfieInput = useRef<HTMLInputElement>(null);
  const [pendingKind, setPendingKind] = useState<MeetingFileKind | null>(null);
  const [form, setForm] = useState<MeetingFormState | null>(null);
  const { locating, locate } = useLocate((lat, lng) =>
    setForm(p => (p ? { ...p, visitLat: lat, visitLng: lng } : p))
  );

  const tasks = useQuery({
    queryKey: ['work-tasks', clientId],
    queryFn: () => clientsApi.tasks(clientId),
  });
  const task = tasks.data?.find(t => t.id === taskId) ?? null;
  const meeting = q.data?.meeting ?? null;
  const options = q.data?.options;

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (form || !task || !q.data) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setForm(
      toForm(
        q.data.meeting,
        { title: task.title, spocId: task.spoc?.id ?? null, dueAt: task.dueAt },
        { id: clientId, name: target.clientName ?? '' }
      )
    );
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [form, task, q.data, clientId, target.clientName]);

  if (q.isLoading || tasks.isLoading || !form || !options)
    return (
      <Panel id={id} labelledBy={labelledBy} onClose={onClose} focusRef={panel}>
        <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
          {q.error || tasks.error ? (
            <ErrorState
              error={(q.error ?? tasks.error) as Error}
              onRetry={() => void q.refetch()}
            />
          ) : (
            <>
              <Spinner /> Opening the meeting…
            </>
          )}
        </div>
      </Panel>
    );

  const set = <K extends keyof MeetingFormState>(k: K, v: MeetingFormState[K]) =>
    setForm(p => (p ? { ...p, [k]: v } : p));
  const completing = form.meetingStatus === 'Completed' && meeting?.meetingStatus !== 'Completed';

  const submit = () => {
    const problem = validate(form);
    if (problem) return toast.error(problem);
    save.mutate(toBody(form), {
      onSuccess: () => {
        toast.success(
          completing ? 'Meeting completed — sent to your lead for approval' : 'Meeting saved'
        );
        onClose();
      },
    });
  };

  return (
    <Panel id={id} labelledBy={labelledBy} onClose={onClose} focusRef={panel}>
      <Bar
        title={form.title || 'Meeting'}
        saving={save.isPending}
        saveLabel={completing ? 'Save & send' : 'Save'}
        onSave={submit}
        onClose={onClose}
        subtitle={`${target.clientName ?? 'This client'}${
          meeting?.updatedAt ? ` · saved ${fmtRelative(meeting.updatedAt)}` : ' · not saved yet'
        }`}
        badges={
          <>
            {form.meetingStatus && (
              <Pill
                tone={
                  form.meetingStatus === 'Completed'
                    ? 'success'
                    : form.meetingStatus === 'Cancelled'
                      ? 'neutral'
                      : 'info'
                }
              >
                {form.meetingStatus}
              </Pill>
            )}
            {meeting?.approvalStatus && (
              <Pill
                tone={
                  meeting.approvalStatus === 'APPROVED'
                    ? 'success'
                    : meeting.approvalStatus === 'REJECTED'
                      ? 'danger'
                      : 'warning'
                }
              >
                {meeting.approvalStatus === 'PENDING'
                  ? 'Waiting for approval'
                  : meeting.approvalStatus === 'APPROVED'
                    ? `Approved${meeting.approvedBy ? ` · ${fullName(meeting.approvedBy)}` : ''}`
                    : 'Sent back'}
              </Pill>
            )}
          </>
        }
      />

      <div className="px-4 py-3">
        {/* the lead signs it off here — the reason the web needed this form at all */}
        {q.data?.canApprove && meeting?.approvalStatus === 'PENDING' && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning/5 px-3 py-2">
            <span className="flex-1 text-[13px]">
              {fullName(task?.assignee)} marked this held. Your sign-off is needed.
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ decision: 'REJECTED' })}
            >
              <Undo2 /> Send back
            </Button>
            <Button
              size="sm"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ decision: 'APPROVED' })}
            >
              <Check /> Approve
            </Button>
          </div>
        )}

        <input
          ref={fileInput}
          type="file"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            if (file && pendingKind) files.upload.mutate({ kind: pendingKind, file });
            e.target.value = '';
            setPendingKind(null);
          }}
        />

        {/* the selfie: front camera on a phone (capture="user"), a file picker on a laptop.
            Choosing the photo uploads it AND fires geolocation in the same gesture, so the
            location belongs to the moment the selfie was taken. */}
        <input
          ref={selfieInput}
          type="file"
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) {
              files.upload.mutate({ kind: 'VISIT_PHOTO', file });
              locate();
            }
            e.target.value = '';
          }}
        />

        <MeetingFields
          form={form}
          set={set}
          options={options}
          spocLabel={task?.spoc ? fullName(task.spoc) : undefined}
          lockClient
          clientId={clientId}
          meeting={meeting}
          onPickSpoc={s => set('spocId', s?.id ?? null)}
          locating={locating}
          onLocate={locate}
          files={{
            busy: files.upload.isPending,
            pending: pendingKind,
            onPick: kind => {
              setPendingKind(kind);
              fileInput.current?.click();
            },
            onRemove: fileId => files.remove.mutate(fileId),
            onOpen: fileId => void files.open(fileId),
            onSelfie: () => selfieInput.current?.click(),
          }}
        />
      </div>
    </Panel>
  );
}
