// File: meetings.ts
// Path: src/types/meetings.ts
//
// Meetings and key accounts (10 Dec 2026). The meeting form was built on the phone first; the
// web now reads and writes the same record through the same API.
//
// Two fields have a standard form and a CASPA form, and the API sends both until the phone app
// moves across: `categoryRef` / `category`, and `revenueAmountRs` / `revenueGenerated`.
// Write the standard one; never write the legacy one from the web.

import type { LookupRef, NamedRef, Person } from './api';
import type { WorkTaskStatus } from './crm';

export type MeetingMode = 'virtual' | 'offline';
export type MeetingStatus = 'Meeting Scheduled' | 'Completed' | 'Cancelled';
export type MeetingApproval = 'PENDING' | 'APPROVED' | 'REJECTED';
export type MeetingFileKind =
  | 'MOM'
  | 'RFP'
  | 'PROPOSAL'
  | 'MOU'
  | 'CREDIT_LETTER'
  | 'SALES_PITCH'
  | 'VISIT_PHOTO';

export interface MeetingFile {
  id: string;
  kind: MeetingFileKind;
  fileName: string;
  createdAt: string;
  uploadedBy?: Person;
}

/** the whole meeting behind a MEETING work task */
export interface MeetingDetail {
  id: string;
  mode: MeetingMode | null;
  link: string | null;
  /** rupees — a number since 10 Dec 2026, so it can be added up */
  revenueAmountRs: string | null;
  /** @deprecated the phone app's text form of revenueAmountRs */
  revenueGenerated: string | null;
  attendeeCount: number | null;
  sfjAttendeeIds: string[];
  sfjAttendees?: Person[];
  clientAttendeeNames: string | null;
  clientAttendeeEmails: string | null;
  minutes: string[];
  meetingStatus: MeetingStatus | null;
  approvalStatus: MeetingApproval | null;
  approvedAt: string | null;
  approvedBy: Person | null;
  proposalStatus: string | null;
  proposalDate: string | null;
  proposalAmountRs: string | null;
  tentativeDate: string | null;
  salesUser: Person | null;
  /** what it was about — an admin-managed pick list */
  categoryId: string | null;
  categoryRef: LookupRef | null;
  /** @deprecated the phone app's text form of categoryRef */
  category: string | null;
  notes: string | null;
  mouShared: boolean | null;
  creditSignedDate: string | null;
  mouStartDate: string | null;
  mouEndDate: string | null;
  semesters: string[];
  credits: string[];
  studentCount: number | null;
  courses: string[];
  visitAddress: string | null;
  visitPincode: string | null;
  visitLat: string | null;
  visitLng: string | null;
  visitAt: string | null;
  files: MeetingFile[];
  updatedAt: string;
}

/** the choices the form offers; `categories` comes from the tenant's pick list */
export interface MeetingOptions {
  modes: readonly MeetingMode[];
  statuses: readonly MeetingStatus[];
  proposalStatuses: readonly string[];
  semesters: readonly string[];
  credits: readonly string[];
  courses: readonly string[];
  fileKinds: readonly MeetingFileKind[];
  categories: LookupRef[];
}

export interface MeetingResponse {
  meeting: MeetingDetail | null;
  options: MeetingOptions;
  /** the lead may approve a completed meeting */
  canApprove: boolean;
}

/** everything the form can send; the task's own fields travel with it */
export type MeetingInput = Partial<{
  title: string;
  spocId: string | null;
  dueAt: string | null;
  mode: MeetingMode | null;
  link: string | null;
  revenueAmountRs: number | null;
  attendeeCount: number | null;
  sfjAttendeeIds: string[];
  clientAttendeeNames: string | null;
  clientAttendeeEmails: string | null;
  minutes: string[];
  meetingStatus: MeetingStatus | null;
  proposalStatus: string | null;
  proposalDate: string | null;
  proposalAmountRs: number | null;
  tentativeDate: string | null;
  salesUserId: string | null;
  categoryId: string | null;
  notes: string | null;
  mouShared: boolean | null;
  creditSignedDate: string | null;
  mouStartDate: string | null;
  mouEndDate: string | null;
  semesters: string[];
  credits: string[];
  studentCount: number | null;
  courses: string[];
  visitAddress: string | null;
  visitPincode: string | null;
  visitLat: number | null;
  visitLng: number | null;
}>;

/** one row of the Meetings page — the task and the part of its meeting a list needs */
export interface MeetingListItem {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  status: WorkTaskStatus;
  closeNote: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: Person;
  createdBy: Person;
  spoc:
    | (Person & { designation: string | null; email: string | null; phone: string | null })
    | null;
  client: {
    id: string;
    name: string;
    entityType: string;
    businessUnit: (NamedRef & { code: string | null }) | null;
  };
  meeting: {
    id: string;
    mode: MeetingMode | null;
    link: string | null;
    meetingStatus: MeetingStatus | null;
    approvalStatus: MeetingApproval | null;
    approvedAt: string | null;
    approvedBy: Person | null;
    categoryId: string | null;
    categoryRef: LookupRef | null;
    proposalStatus: string | null;
    proposalAmountRs: string | null;
    proposalDate: string | null;
    revenueAmountRs: string | null;
    attendeeCount: number | null;
    salesUser: Person | null;
    visitAt: string | null;
    visitAddress: string | null;
    _count: { files: number };
  } | null;
}

export interface MeetingStats {
  upcoming: number;
  thisWeek: number;
  held: number;
  needsApproval: number;
  revenueRs: string;
  proposalRs: string;
}

// ── key accounts ─────────────────────────────────────────────────────────────

export interface KeyAccountClient {
  id: string;
  name: string;
  entityType: string;
  status: string;
  website: string | null;
  updatedAt: string;
  businessUnit: (NamedRef & { code: string | null }) | null;
  serviceLines: (NamedRef & { code: string | null })[];
  holders: Person[];
  /** when the first star went on it */
  heldSince: string | null;
  spocCount: number;
  meetingsHeld: number;
  meetingsOpen: number;
  nextMeetingAt: string | null;
  revenueRs: number;
  proposalRs: number;
}

export interface KeyAccountSpoc {
  id: string;
  firstName: string;
  lastName: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
  isActive: boolean;
  updatedAt: string;
  keyAccountUser: Person | null;
  handler: Person | null;
  salesStatus: { id: string; label: string } | null;
  businessUnit: (NamedRef & { code: string | null }) | null;
  serviceLine: (NamedRef & { code: string | null }) | null;
  client: NamedRef;
  _count: { tasks: number };
}

export interface KeyAccountStats {
  clients: number;
  spocs: number;
  revenueRs: number;
  proposalRs: number;
  meetingsOpen: number;
  /** key accounts with nothing booked — the ones worth chasing */
  noNextMeeting: number;
}
