// File: callPriority.ts
// Path: src/types/callPriority.ts
//
// CASPA 📞 Call Priority — SPOCs mailed on the previous working day, and the after-the-call update.

import type { NamedRef } from './api';
import type { LeadStage } from './crm';

export type CallStatus =
  | 'NO_ANSWER'
  | 'BUSY'
  | 'SWITCHED_OFF'
  | 'WRONG_NUMBER'
  | 'NUMBER_NOT_AVAILABLE'
  | 'CONNECTED_NOT_RELEVANT'
  | 'CONNECTED_ASK_TO_CALL_LATER'
  | 'CONNECTED_INTERESTED'
  | 'CONNECTED_MEETING_REQUESTED'
  | 'MEETING_FIXED'
  | 'EMAIL_PROPOSAL_REQUESTED'
  | 'FOLLOW_UP_REQUIRED'
  | 'NOT_INTERESTED'
  | 'REFERRED_TO_ANOTHER_SPOC'
  | 'DATA_CORRECTION_REQUIRED';

export interface CallStatusOption {
  value: CallStatus;
  label: string;
  needsFollowUp: boolean;
}

export interface CallPriorityRow {
  spocId: string;
  name: string;
  designation: string | null;
  email: string | null;
  phone: string | null;
  client: NamedRef;
  assignedSales: NamedRef[];
  owner: NamedRef | null;
  /** false = listed as the client's Assigned Sales only: the call can be logged, the full record stays closed */
  canOpen: boolean;
  campaigns: NamedRef[];
  stage: string;
  mailStatus: string;
  sender: string | null;
  sentAt: string | null;
  callStatus: CallStatus | null;
  callStatusAt: string | null;
  lastCallAt: string | null;
  calledToday: boolean;
  calls: number;
  lastRemarks: string | null;
  /** the last 10 comments and call remarks, newest first */
  comments: { text: string; at: string; by: string | null }[];
  salesStatus: { id: string; label: string } | null;
  leadStage: LeadStage;
}

export interface CallPriority {
  day: string;
  defaultDay: string;
  rows: CallPriorityRow[];
  totals: {
    spocs: number;
    called: number;
    connected: number;
    meetings: number;
    skippedNoMobile: number;
  };
  days: { day: string; spocs: number }[];
  statuses: CallStatusOption[];
}

export interface CallEvent {
  id: string;
  status: CallStatus;
  prevStatus: CallStatus | null;
  remarks: string | null;
  followUpAt: string | null;
  source: 'MANUAL' | 'CALL_PRIORITY' | 'IMPORT' | 'API';
  occurredAt: string;
  calledBy: NamedRef | null;
  followUpTask?: { id: string; status: string; dueAt: string | null } | null;
}

export interface LogCallInput {
  /** left out = only the comment, sales status or follow-up is saved; no call is logged */
  status?: CallStatus;
  remarks?: string;
  followUpAt?: string;
  salesStatusId?: string | null;
  source?: 'MANUAL' | 'CALL_PRIORITY';
}

/** CASPA's labels — also used where the list isn't loaded (SPOC page, history) */
export const CALL_STATUS_LABEL: Record<CallStatus, string> = {
  NO_ANSWER: 'No Answer',
  BUSY: 'Busy',
  SWITCHED_OFF: 'Switched Off',
  WRONG_NUMBER: 'Wrong Number',
  NUMBER_NOT_AVAILABLE: 'Number Not Available',
  CONNECTED_NOT_RELEVANT: 'Connected - Not Relevant',
  CONNECTED_ASK_TO_CALL_LATER: 'Connected - Ask to Call Later',
  CONNECTED_INTERESTED: 'Connected - Interested',
  CONNECTED_MEETING_REQUESTED: 'Connected - Meeting Requested',
  MEETING_FIXED: 'Meeting Fixed',
  EMAIL_PROPOSAL_REQUESTED: 'Email/Proposal Requested',
  FOLLOW_UP_REQUIRED: 'Follow-up Required',
  NOT_INTERESTED: 'Not Interested',
  REFERRED_TO_ANOTHER_SPOC: 'Referred to Another SPOC',
  DATA_CORRECTION_REQUIRED: 'Data Correction Required',
};
export const CALL_NEEDS_FOLLOW_UP: CallStatus[] = [
  'CONNECTED_ASK_TO_CALL_LATER',
  'CONNECTED_MEETING_REQUESTED',
  'FOLLOW_UP_REQUIRED',
];
export const callTone = (
  s: CallStatus | null
): 'success' | 'info' | 'warning' | 'danger' | 'neutral' =>
  !s
    ? 'neutral'
    : s === 'MEETING_FIXED' ||
        s === 'CONNECTED_INTERESTED' ||
        s === 'CONNECTED_MEETING_REQUESTED' ||
        s === 'EMAIL_PROPOSAL_REQUESTED'
      ? 'success'
      : s.startsWith('CONNECTED') || s === 'FOLLOW_UP_REQUIRED'
        ? 'info'
        : s === 'NOT_INTERESTED' || s === 'WRONG_NUMBER' || s === 'DATA_CORRECTION_REQUIRED'
          ? 'danger'
          : 'warning';

// ── 🎯 Pre MQL / MQL / SQL board (CASPA sql_leads), derived from replies, meetings and deals
export interface LeadRow {
  spocId: string;
  name: string;
  designation: string | null;
  email: string | null;
  phone: string | null;
  client: NamedRef;
  businessUnit: NamedRef;
  serviceLine: NamedRef;
  owner: NamedRef | null;
  assignedSales: NamedRef[];
  /** CASPA "Created By": who made the campaign they replied to, or added them by hand */
  createdBy: NamedRef | null;
  /** the newest of reply, comeback, call, meeting, proposal */
  activity: { what: string; at: string | null } | null;
  comment: { text: string; at: string; by: string | null } | null;
  stage: 'PRE_MQL' | 'MQL' | 'SQL';
  manual: { stage: LeadStage; at: string | null; by: NamedRef | null } | null;
  emailReplies: number;
  waReplies: number;
  firstReply: string | null;
  lastContact: string | null;
  lastReply: {
    at: string;
    channel: 'EMAIL' | 'WHATSAPP';
    campaign: NamedRef;
    subject: string | null;
    text: string | null;
  } | null;
  callStatus: CallStatus | null;
  callStatusAt: string | null;
  lastCallAt: string | null;
  meetings: number;
  proposals: number;
  deals: number;
  revenueRs: number;
  /** CASPA "📞 Added": comebacks recorded by hand (call / WhatsApp / LinkedIn …) */
  added: { id: string; source: string; at: string; remarks: string | null; by: NamedRef | null }[];
}

export interface LeadsBoard {
  rows: LeadRow[];
  counts: {
    leads: number;
    preMql: number;
    mql: number;
    sql: number;
    emailReplies: number;
    waReplies: number;
    manual: number;
    called: number;
    notCalled: number;
    meetings: number;
    proposals: number;
    noOwner: number;
    revenueRs: number;
    /** CASPA "No SPOC By" tab: the client has no Assigned Sales */
    noSales: number;
    added: number;
  };
}

// ── CASPA "＋ Add Pre MQL" (tbl_premql_manual_leads) ──────────────────────────────────────
export const PREMQL_SOURCES = [
  'Call',
  'WhatsApp',
  'LinkedIn',
  'Email',
  'Walk-in',
  'Other',
] as const;
export type PreMqlSource = (typeof PREMQL_SOURCES)[number];

export interface PreMqlLookup {
  id: string;
  name: string;
  designation: string | null;
  phone: string | null;
  spocBy: NamedRef | null;
  client: NamedRef;
  assignedSales: NamedRef[];
}

export interface PreMqlEntry {
  id: string;
  source: string;
  receivedAt: string;
  remarks: string | null;
  createdAt: string;
  addedBy: NamedRef | null;
  spocBy: NamedRef | null;
  spoc: {
    id: string;
    name: string;
    designation: string | null;
    email: string | null;
    phone: string | null;
    businessUnit: NamedRef;
    serviceLine: NamedRef;
  };
  client: NamedRef;
}

export interface PreMqlBody {
  spocId: string;
  source: PreMqlSource;
  receivedAt: string;
  remarks?: string | null;
  spocById?: string | null;
}

/** CASPA b2g "＋ Add MQL" (tbl_b2g_mql): an MQL with its PDF, assigned to someone */
export interface MqlRecord {
  id: string;
  receivedOn: string;
  fileName: string | null;
  createdAt: string;
  spoc: {
    id: string;
    firstName: string;
    lastName: string | null;
    designation: string | null;
    email: string | null;
    phone: string | null;
    leadStage: 'NONE' | 'PRE_MQL' | 'MQL' | 'SQL';
  };
  client: NamedRef;
  assignedTo: NamedRef | null;
  addedBy: NamedRef | null;
  /** sift = opens here; caspa = the PDF sits in CASPA's private store (name only) */
  file: 'sift' | 'caspa' | null;
}
export interface MqlList {
  rows: MqlRecord[];
  mine: number;
  all: boolean;
}
