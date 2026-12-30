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
  /** key-account clients in scope — the MOM's "total clients" card */
  clients: number;
  /** SPOCs personally starred as key contacts — "key account spots" */
  spocs: number;
  /** every SPOC under those clients, starred or not — "total spots" */
  totalSpocs: number;
  /** meetings marked done against these accounts — "meetings held" */
  meetingsHeld: number;
  /** proposals ever sent from these accounts — "proposals shared" */
  proposalsShared: number;
  revenueRs: number;
  proposalRs: number;
  meetingsOpen: number;
  /** key accounts with nothing booked — the ones worth chasing */
  noNextMeeting: number;
}

// ── coverage (the CEO dashboard) ─────────────────────────────────────────────
//
// Reach and gaps, not money: how much of the book we can actually contact. The same shape
// serves every slice — which business unit or service line is a filter on the request.

/** one bar in the "SPOCs by …" charts */
export interface CoverageBreakdown {
  /** what the drill-down filters on: a category id, or the state's own name */
  key: string;
  label: string;
  spocs: number;
  clients: number;
}

export interface Coverage {
  clients: { total: number; withSpoc: number; withoutSpoc: number };
  spocs: {
    total: number;
    uniqueEmails: number;
    duplicateEmails: number;
    /** SPOC rows sharing those addresses */
    duplicateRows: number;
    /** SL3 — distinct mobile numbers (last 10 digits), repeated ones, the rows on them, blanks */
    uniqueMobiles?: number;
    duplicateMobiles?: number;
    duplicateMobileRows?: number;
    blankMobiles?: number;
    perClient: number;
    clientsCovered: number;
  };
  reach: {
    email: number;
    noEmail: number;
    mobile: number;
    noMobile: number;
    linkedin: number;
    noLinkedin: number;
    emailAndMobile: number;
    anyGap: number;
    /** a campaign message has actually gone out to them */
    waSent: number;
    waNotSent: number;
  };
  csr: {
    totalSpentRs: string;
    clientsWithFigure: number;
    topSpenders: { id: string; name: string; fy: string | null; spentRs: string }[];
  };
  programs: {
    withPrograms: number;
    withoutPrograms: number;
    /** name-matched: the Schedule VII sector links did not survive the CASPA migration */
    withSkilling: number;
    withoutSkilling: number;
    withPlacement: number;
    withoutPlacement: number;
    /** SL11 — clients with a Tech Stack / Job Stack report on file (CASPA tbl_client_attachments) */
    withTech: number;
    withoutTech: number;
    withJob: number;
    withoutJob: number;
  };
  /** touched by a task, note, logged call or recorded activity */
  worked: { clients: number; notWorked: number; spocs: number; spocsNotWorked: number };
  /** CASPA's lead marks for this slice — scoped by the owner / BU / service-line filters */
  funnel: { preMql: number; mql: number; sql: number; callPriority: number };
  categoriesRepresented: number;
  /** the two mini charts beside the cards, same slice as every figure above */
  breakdowns: {
    byCategory: CoverageBreakdown[];
    byState: CoverageBreakdown[];
    byCallStatus?: CoverageBreakdown[];
  };
  /** SL2 — CASPA's assignment + call-status cards, same slice */
  assignment?: {
    clientsAssigned: number;
    clientsUnassigned: number;
    spocsAssigned: number;
    spocsUnassigned: number;
  };
  callStatus?: { withStatus: number; noStatus: number };
  byBusinessUnit: { id: string; label: string; code: string | null; spocs: number }[];
  byServiceLine: { id: string; label: string; code: string | null; spocs: number }[];
}

export type CoverageField =
  | 'category'
  | 'state'
  | 'designation'
  | 'salesStatus'
  | 'handler'
  | 'businessUnit'
  | 'serviceLine';

export interface CoverageBar {
  key: string;
  label: string;
  count: number;
}

export type CoverageGroupBy = 'category' | 'businessUnit' | 'serviceLine' | 'state';

/** CASPA's Category Report, one row per group */
export interface CoverageReportRow {
  key: string;
  label: string;
  totalClients: number;
  clientsWithSpoc: number;
  clientsWithoutSpoc: number;
  spocs: number;
  hasEmail: number;
  noEmail: number;
  hasMobile: number;
  noMobile: number;
  hasEmailAndMobile: number;
  hasLinkedin: number;
  noLinkedin: number;
}
export interface CoverageReport {
  rows: CoverageReportRow[];
  /** the "All" row: each client counted once */
  grand: CoverageReportRow;
}
export type CoverageReportMetric =
  | 'all'
  | 'with'
  | 'without'
  | 'spocs'
  | 'hasEmail'
  | 'noEmail'
  | 'hasMobile'
  | 'noMobile'
  | 'both'
  | 'hasLinkedin'
  | 'noLinkedin';
/** the clients behind the dashboard's client cards */
export type ScopeClientList = 'all' | 'none' | 'assigned' | 'unassigned';
export interface ScopeClients {
  total: number;
  rows: {
    id: string;
    caspaId: number | null;
    name: string;
    industry: string | null;
    state: string | null;
    category: string | null;
    csrSpentRs: number | null;
    csrFy: string | null;
    skilling: number;
    placement: number;
    assignedTo: string[];
  }[];
}
/** the records behind one number of the report */
export interface CoverageReportClients {
  total: number;
  withSpoc: number;
  withoutSpoc: number;
  rows: {
    id: string;
    caspaId: number | null;
    name: string;
    industry: string | null;
    spocs: number;
    email: number;
    mobile: number;
    both: number;
  }[];
}
export interface CoverageReportSpocs {
  total: number;
  rows: import('./clientReach').SpocRow[];
}

// ── assignments (who works which client, who owns which SPOC) ────────────────
//
// CASPA's client_assignment_report.php, and its words: "Assigned Clients", "Assign Sales",
// "Key Account". Separate from handovers: an assignment is a state you edit, a handover is an
// event recorded because somebody left.

export type AssignmentTab = 'clients' | 'spocs' | 'unassigned' | 'unassigned_spocs' | 'history';

export interface AssignmentClientRow {
  id: string;
  legacyId: number | null;
  name: string;
  entityType: string;
  businessUnit: (NamedRef & { code: string | null }) | null;
  category: { id: string; label: string } | null;
  state: string | null;
  pincode: string | null;
  keyAccount: Person[];
  /** CASPA's "Assign Sales" — the people on the client right now */
  assignSales: Person[];
  assignedAt: string | null;
  spocs: number;
  /** SPOC counts per service line, keyed by its code: { KAAS: 4, TAAS: 1, CSR: 2 } */
  byServiceLine: Record<string, number>;
}

export interface AssignmentSpocRow {
  id: string;
  legacyId: number | null;
  firstName: string;
  lastName: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
  owner: (Person & { isActive: boolean }) | null;
  keyAccount: Person | null;
  salesStatus: { id: string; label: string } | null;
  businessUnit: (NamedRef & { code: string | null }) | null;
  serviceLine: (NamedRef & { code: string | null }) | null;
  client: { id: string; name: string; legacyId: number | null };
  category: { id: string; label: string } | null;
}

export interface AssignmentHistoryRow {
  when: string;
  kind: 'Client' | 'SPOC';
  client: NamedRef | null;
  spoc: { id: string; name: string } | null;
  what: string;
  field: string;
  previous: string;
  next: string;
  by: Person | null;
  note: string | null;
}

/** one labelled value for a key-account chart (CASPA's mkBar/mkDonut rows) */
export interface KaDatum {
  label: string;
  value: number;
}

/** CASPA dashboard_key_account, as data: the funnel and every tab's breakdowns */
export interface KeyAccountAnalytics {
  funnel: { clients: number; spocs: number; meetings: number; proposals: number; closed: number };
  clients: { byCategory: KaDatum[]; updated: KaDatum[] };
  spocs: { byCategory: KaDatum[]; coverage: KaDatum[] };
  meetings: { outcomes: KaDatum[]; overTime: KaDatum[] };
  proposals: { byStatus: KaDatum[]; value: KaDatum[] };
  kaSpocs: { ownership: KaDatum[] };
}

/** workspace charts row — time series we actually hold (tenant-wide) */
export interface CoverageTrends {
  messagesByDay: { bucket: string; value: number }[];
  meetingsByMonth: { bucket: string; value: number }[];
  spocsByMonth: { bucket: string; value: number }[];
  /** clients per CSR-spend band (ordered small→large) */
  financialBands: { bucket: string; value: number }[];
}

/** SL1 — GET /dashboard/coverage/spoc-summary (CASPA's 🎯 SPOC Summary) */
export interface SpocSummaryStats {
  total: number;
  clients: number;
  hasEmail: number;
  noEmail: number;
  hasMobile: number;
  noMobile: number;
  hasLinkedin: number;
  noLinkedin: number;
}
export interface SpocSummaryGroup extends SpocSummaryStats {
  /** the raw designation text, or the role pick-list id ('' = not set) */
  value: string;
  label: string;
}
export interface SpocSummary {
  groupBy: 'designation' | 'role';
  groupCount: number;
  truncated: boolean;
  groups: SpocSummaryGroup[];
  totals: SpocSummaryStats;
}
