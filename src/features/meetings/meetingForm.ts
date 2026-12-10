// File: meetingForm.ts
// Path: src/features/meetings/meetingForm.ts
//
// The meeting form's state and the two conversions around it — server row in, API body out.
// Kept apart from the components so a new meeting and an existing one are the same shape and
// the same rules; there is no second place where, say, revenue is parsed differently.

import type { MeetingDetail, MeetingInput } from '@/types/meetings';

/** every field the form edits; strings throughout so inputs stay controlled */
export interface MeetingFormState {
  title: string;
  spocId: string | null;
  /** filled in from the SPOC — shown, never typed */
  clientId: string | null;
  clientName: string;
  when: string;
  mode: string | null;
  link: string;
  categoryId: string | null;
  meetingStatus: string | null;
  attendeeCount: string;
  sfjAttendeeIds: string[];
  clientNames: string;
  clientEmails: string;
  minutes: string[];
  proposalStatus: string | null;
  proposalDate: string;
  proposalAmount: string;
  tentativeDate: string;
  salesUserId: string | null;
  revenue: string;
  mouShared: boolean;
  creditSignedDate: string;
  mouStartDate: string;
  mouEndDate: string;
  semesters: string[];
  credits: string[];
  studentCount: string;
  courses: string[];
  visitAddress: string;
  visitPincode: string;
  visitLat: string;
  visitLng: string;
  notes: string;
}

const day = (v: string | null | undefined) => (v ? v.slice(0, 10) : '');

/** an ISO instant as the value a datetime-local input wants (the local clock) */
export const localDateTime = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const num = (s: string) => {
  const t = s.replace(/[^\d.]/g, '');
  return t === '' ? null : Number(t);
};
const trimmed = (s: string) => s.trim() || null;

/** a blank meeting, with whatever the page already knows filled in */
export function blankMeeting(seed: {
  clientId?: string;
  clientName?: string;
  spocId?: string;
}): MeetingFormState {
  const next = new Date();
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return {
    title: '',
    spocId: seed.spocId ?? null,
    clientId: seed.clientId ?? null,
    clientName: seed.clientName ?? '',
    // the next full hour: almost always right, and always easier than an empty box
    when: localDateTime(next.toISOString()),
    mode: null,
    link: '',
    categoryId: null,
    meetingStatus: 'Meeting Scheduled',
    attendeeCount: '',
    sfjAttendeeIds: [],
    clientNames: '',
    clientEmails: '',
    minutes: ['', '', '', ''],
    proposalStatus: null,
    proposalDate: '',
    proposalAmount: '',
    tentativeDate: '',
    salesUserId: null,
    revenue: '',
    mouShared: false,
    creditSignedDate: '',
    mouStartDate: '',
    mouEndDate: '',
    semesters: [],
    credits: [],
    studentCount: '',
    courses: [],
    visitAddress: '',
    visitPincode: '',
    visitLat: '',
    visitLng: '',
    notes: '',
  };
}

export function toForm(
  m: MeetingDetail | null,
  task: { title: string; spocId: string | null; dueAt: string | null },
  client: { id: string; name: string }
): MeetingFormState {
  return {
    ...blankMeeting({}),
    title: task.title,
    spocId: task.spocId,
    clientId: client.id,
    clientName: client.name,
    when: localDateTime(task.dueAt),
    mode: m?.mode ?? null,
    link: m?.link ?? '',
    categoryId: m?.categoryId ?? null,
    meetingStatus: m?.meetingStatus ?? 'Meeting Scheduled',
    attendeeCount: m?.attendeeCount != null ? String(m.attendeeCount) : '',
    sfjAttendeeIds: m?.sfjAttendeeIds ?? [],
    clientNames: m?.clientAttendeeNames ?? '',
    clientEmails: m?.clientAttendeeEmails ?? '',
    minutes: [0, 1, 2, 3].map(i => m?.minutes?.[i] ?? ''),
    proposalStatus: m?.proposalStatus ?? null,
    proposalDate: day(m?.proposalDate),
    proposalAmount: m?.proposalAmountRs ?? '',
    tentativeDate: day(m?.tentativeDate),
    salesUserId: m?.salesUser?.id ?? null,
    // the number, not the CASPA text — the text is only still there for the phone app
    revenue: m?.revenueAmountRs ?? '',
    mouShared: m?.mouShared ?? false,
    creditSignedDate: day(m?.creditSignedDate),
    mouStartDate: day(m?.mouStartDate),
    mouEndDate: day(m?.mouEndDate),
    semesters: m?.semesters ?? [],
    credits: m?.credits ?? [],
    studentCount: m?.studentCount != null ? String(m.studentCount) : '',
    courses: m?.courses ?? [],
    visitAddress: m?.visitAddress ?? '',
    visitPincode: m?.visitPincode ?? '',
    visitLat: m?.visitLat ?? '',
    visitLng: m?.visitLng ?? '',
    notes: m?.notes ?? '',
  };
}

export function toBody(f: MeetingFormState): MeetingInput & { title: string } {
  return {
    title: f.title.trim() || 'Meeting',
    spocId: f.spocId,
    dueAt: f.when ? new Date(f.when).toISOString() : null,
    mode: (f.mode as MeetingInput['mode']) ?? null,
    link: trimmed(f.link),
    categoryId: f.categoryId,
    meetingStatus: (f.meetingStatus as MeetingInput['meetingStatus']) ?? null,
    attendeeCount: num(f.attendeeCount),
    sfjAttendeeIds: f.sfjAttendeeIds,
    clientAttendeeNames: trimmed(f.clientNames),
    clientAttendeeEmails: trimmed(f.clientEmails),
    // keep the blanks between filled boxes, drop the trailing ones
    minutes: f.minutes.map(x => x.trim()).filter((x, i, a) => x || a.slice(i).some(Boolean)),
    proposalStatus: f.proposalStatus,
    proposalDate: f.proposalDate || null,
    proposalAmountRs: num(f.proposalAmount),
    tentativeDate: f.tentativeDate || null,
    salesUserId: f.salesUserId,
    revenueAmountRs: num(f.revenue),
    mouShared: f.mouShared,
    creditSignedDate: f.creditSignedDate || null,
    mouStartDate: f.mouStartDate || null,
    mouEndDate: f.mouEndDate || null,
    semesters: f.semesters,
    credits: f.credits,
    studentCount: num(f.studentCount),
    courses: f.courses,
    visitAddress: trimmed(f.visitAddress),
    visitPincode: trimmed(f.visitPincode),
    visitLat: num(f.visitLat),
    visitLng: num(f.visitLng),
    notes: trimmed(f.notes),
  };
}

/** what stops a save, in one place so both forms refuse the same things */
export function validate(f: MeetingFormState): string | null {
  if (!f.title.trim()) return 'Say what the meeting is about';
  if (!f.clientId) return 'Say who you are meeting';
  if (f.mode === 'virtual' && !f.link.trim()) return 'A virtual meeting needs its link';
  return null;
}
