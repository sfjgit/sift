// File: crm.ts
// Path: src/types/crm.ts
//
// Client / SPOC / CSR shapes — mirror the selects in crm-core-service controllers.

import type { LookupRef, NamedRef, Person } from './api';

export type ClientStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE';

/** what kind of organisation a client is */
export type ClientEntityType = 'COMPANY' | 'GOVERNMENT' | 'INSTITUTION';

/** BU / service line as embedded in a client */
export interface OrgRef {
  id: string;
  name: string;
  code: string | null;
}
export type EmailStatus = 'UNVERIFIED' | 'GOOD' | 'RISKY' | 'BAD';
export type ValidationBand = 'READY' | 'REVIEW' | 'NOT_USABLE';

export type ClientActivityType =
  | 'CLIENT_CREATED'
  | 'CLIENT_UPDATED'
  | 'CLIENT_APPROVED'
  | 'SPOC_ADDED'
  | 'SPOC_UPDATED'
  | 'SPOC_REASSIGNED'
  | 'NOTE_ADDED'
  | 'LOCATION_ADDED'
  | 'TECHNOLOGY_UPDATED'
  | 'DOCUMENT_ADDED'
  | 'FINANCIALS_UPDATED'
  | 'PROGRAMS_ADDED'
  | 'PROGRAMS_UPDATED'
  | 'OUTREACH_GENERATED'
  | 'STEP_RUN_STARTED'
  | 'STEP_RUN_FINISHED'
  | 'STEP_RUN_FAILED'
  | 'SPOC_APPROVED'
  | 'SPOC_REJECTED'
  | 'OUTREACH_UPDATED'
  | 'CLIENT_ASSIGNED'
  | 'NOTE_UPDATED'
  | 'TASK_ADDED'
  | 'TASK_UPDATED'
  | 'TASK_CLOSED'
  | 'SALES_STATUS_CHANGED'
  | 'INTERACTION_LOGGED';

// ── clients ──────────────────────────────────────────────────────────────────

export type ClientOwnership = 'PRIVATE' | 'CENTRAL_GOVT' | 'STATE_GOVT';
export type GovtLevel = 'CENTRAL' | 'STATE' | 'DISTRICT' | 'LOCAL';

/** add-on: company registration (MCA) */
export interface ClientRegistrationInfo {
  cin: string | null;
  ownership: ClientOwnership | null;
  companyClass: string | null;
  yearOfIncorporation: number | null;
  isListed: boolean | null;
  marketCapRs: string | null;
  subCategory: string | null;
  updatedAt: string;
}
/** add-on: CSR profile */
export interface ClientCsrInfo {
  csrRole: LookupRef | null;
  csrEligible: boolean | null;
  foundationName: string | null;
  foundationWebsite: string | null;
  updatedAt: string;
}
/** CASPA dep_category of a government body */
export type DepartmentCategory = 'Skilling' | 'SPSU' | 'CPSU';
/** add-on: government body (B2G) */
export interface ClientGovtInfo {
  level: GovtLevel | null;
  orgType: LookupRef | null;
  parent: { id: string; name: string } | null;
  nodalMinistry: { id: string; name: string } | null;
  ministryName: string | null;
  departmentName: string | null;
  departmentCategory: DepartmentCategory | null;
  stateSkillBody: string | null;
  sector: string | null;
  skillFamily: string | null;
  isNational: boolean | null;
  schemeType: string | null;
  estimatedBudget: string | null;
  tenderPortal: string | null;
  tenderAuthority: string | null;
  priority: 'H' | 'M' | 'L' | null;
  digitalMaturity: string | null;
  updatedAt: string;
}

/** add-on: educational institution (B2I) */
export interface ClientInstitutionInfo {
  instituteType: LookupRef | null;
  typeDetail: string | null;
  affiliatingUniversity: string | null;
  aisheCode: string | null;
  aicteId: string | null;
  ugcStatus: string | null;
  accreditations: string[];
  naacGrade: string | null;
  yearFounded: number | null;
  isAutonomous: boolean | null;
  autonomyTill: string | null;
  forWomen: boolean | null;
  isMinority: boolean | null;
  programmes: string | null;
  levels: string | null;
  streams: string | null;
  cluster: string | null;
  setting: string | null;
  updatedAt: string;
}

export interface ClientListItem {
  id: string;
  entityType: ClientEntityType;
  name: string;
  shortName: string | null;
  /** company group (Adani Group …) */
  groupName: string | null;
  /** the organisation's own office email / phone */
  email: string | null;
  phone: string | null;
  /** which add-ons the client has (true / false, kept by the database) */
  hasCompany: boolean;
  isCsr: boolean;
  isGovt: boolean;
  isInstitution: boolean;
  institution: ClientInstitutionInfo | null;
  /** add-ons (null when the client has none) — cin / industry / csrSpentRs … below are read from them.
   *  company = registration (old name, same object) */
  company: ClientRegistrationInfo | null;
  registration: ClientRegistrationInfo | null;
  csr: ClientCsrInfo | null;
  govt: ClientGovtInfo | null;
  cin: string | null;
  website: string | null;
  linkedinUrl: string | null;
  status: ClientStatus;
  /** exact head count if known, and its band (EMPLOYEE_SIZE) */
  employeeCount: number | null;
  employeeSize: LookupRef | null;
  /** newest FY with a CSR spent figure, and that figure (₹, decimal string) */
  csrFy: string | null;
  csrSpentRs: string | null;
  createdAt: string;
  updatedAt: string;
  industry: LookupRef | null;
  category: LookupRef | null;
  businessUnit: OrgRef | null;
  serviceLines: { serviceLine: OrgRef }[];
  createdBy: Person;
  /** the primary location only */
  locations: {
    id: string;
    addressLine: string | null;
    city: string | null;
    district: string | null;
    state: string | null;
    country: string | null;
    pincode: string | null;
  }[];
  /** spocs = the ones this user may see; branches = active offices other than the head office */
  _count: { spocs: number; branches: number };
  /** people who work this client (set by super admin / clients.assign) */
  /** role: SALES = CASPA "Assigned Sales"; DEVELOPER = CASPA assign_to (finds the SPOCs) */
  assignments: { assignedAt: string; user: Person; role?: 'SALES' | 'DEVELOPER' }[];
  approvedAt: string | null;
  approvedBy: Person | null;
  /** list rows: one per technology area (detail has the full rows) */
  technologies?: { details: string; category: LookupRef }[];
  /** list rows: latest FY only; absent without client_financials.read */
  csrFinancials?: Pick<
    ClientCsrFinancial,
    'fy' | 'obligationRs' | 'budgetRs' | 'spentRs' | 'unspentRs'
  >[];
  corporateFinancials?: Pick<
    ClientCorporateFinancial,
    'fy' | 'revenueRs' | 'netProfitRs' | 'netWorthRs' | 'paidUpCapitalRs' | 'authorisedCapitalRs'
  >[];
  /** list rows: absent without client_documents.read */
  documents?: { id: string; fy: string; type: LookupRef }[];
  /** list rows only: what the CRM holds and the last pipeline run */
  coverage?: ClientCoverage;
  /** sales marks */
  csrEligible: boolean | null;
  /** PROJECT lookup ids */
  projectIds: string[];
  projectSetAt: string | null;
  projectSetBy: Person | null;
  /** personal key-account stars — many users per client */
  keyAccounts: { createdAt: string; user: Person }[];
}

export interface ClientAssignment {
  id: string;
  note: string | null;
  assignedAt: string;
  endedAt: string | null;
  user: Person & { email: string };
  assignedBy: Person & { email: string };
}

/** latest run of one step for a client (anyone's) — the list's step columns */
export interface ClientStepCell {
  id: string;
  status: StepRunStatus;
  note: string | null;
  createdAt: string;
  requestedBy: Person;
}

export interface ClientCoverage {
  reports: number;
  spocs: number;
  approvedSpocs: number;
  figureYears: number;
  programs: number;
  outreachPacks: number;
  outreachSent: number;
  lastRun: {
    id: string;
    status: StepRunStatus;
    note: string | null;
    createdAt: string;
    step: { key: string; label: string };
  } | null;
  steps: Partial<Record<string, ClientStepCell>>;
  /** a website request waiting for an admin, or who changed the website in the last 14 days */
  website?: {
    waiting?: { since: string; by: string };
    changed?: { at: string; by: string | null };
  } | null;
}

export interface ClientLocation {
  id: string;
  name: string | null;
  addressLine: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  latitude: string | null;
  longitude: string | null;
  isPrimary: boolean;
  isActive: boolean;
  dmEvidence: string | null;
  createdAt: string;
  type: LookupRef | null;
  addedBy: Person | null;
  _count: { spocs: number };
}

export interface ClientTechnology {
  id: string;
  details: string;
  updatedAt: string;
  category: LookupRef;
  addedBy: Person | null;
}

export interface ClientNote {
  id: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  author: Person;
  /** set when the comment is about one SPOC */
  spoc: Person | null;
  /** set when the comment is about one section of the client page */
  section?: NoteSection | null;
}

/** client-page sections that take their own comments (CASPA tab comments) */
export type NoteSection =
  | 'info'
  | 'branches'
  | 'skilling'
  | 'sales_assets'
  | 'marketing_assets'
  | 'csr'
  | 'reports'
  | 'spocs'
  | 'technology'
  | 'outreach'
  | 'meetings';

// ── tasks / calls / meetings ─────────────────────────────────────────────────

export type WorkTaskKind = 'TASK' | 'CALL' | 'MEETING';
export type WorkTaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface WorkTask {
  id: string;
  kind: WorkTaskKind;
  title: string;
  notes: string | null;
  dueAt: string | null;
  status: WorkTaskStatus;
  /** what happened (a meeting's minutes) */
  closeNote: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: Person;
  createdBy: Person;
  closedBy: Person | null;
  spoc: Person | null;
}

export interface WorkTaskInput {
  spocId?: string | null;
  kind?: WorkTaskKind;
  title: string;
  notes?: string | null;
  dueAt?: string | null;
  assigneeId?: string;
}

export type InteractionChannel = 'EMAIL' | 'CALL' | 'WHATSAPP' | 'LINKEDIN' | 'OTHER';

export interface ClientDocument {
  id: string;
  fy: string;
  fileKey: string;
  fileName: string | null;
  sourceUrl: string | null;
  createdAt: string;
  type: LookupRef;
}

export type CsrImplementationMode = 'DIRECT' | 'AGENCY';

export interface CsrAgency {
  id: string;
  name: string;
  registrationNo: string | null;
  website: string | null;
}

export interface CsrProgramLocation {
  id: string;
  state: string;
  district: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
}

/** one project from the annual CSR report's project table */
export interface ClientCsrProgram {
  id: string;
  fy: string;
  name: string;
  sectorText: string | null;
  sectors: { sector: { id: string; code: string; label: string } }[];
  isOngoing: boolean | null;
  duration: string | null;
  isLocalArea: boolean | null;
  locations: CsrProgramLocation[];
  locationNote: string | null;
  budgetRs: string | null;
  spentRs: string | null;
  unspentTransferredRs: string | null;
  mode: CsrImplementationMode | null;
  agency: CsrAgency | null;
  beneficiaries: string | null;
  /** UN SDGs 1–17 */
  sdgs?: number[];
  sourceUrl: string | null;
  isLocked: boolean;
  updatedAt: string;
}

export interface CsrProgramInput {
  fy: string;
  name: string;
  sectorIds: string[];
  isOngoing: boolean | null;
  duration: string | null;
  isLocalArea: boolean | null;
  locations: {
    state: string;
    district: string | null;
    city: string | null;
    latitude: number | null;
    longitude: number | null;
  }[];
  locationNote: string | null;
  budgetRs: number | null;
  spentRs: number | null;
  unspentTransferredRs: number | null;
  mode: CsrImplementationMode | null;
  agencyId?: string | null;
  agencyName?: string | null;
  agencyRegistrationNo?: string | null;
  beneficiaries: string | null;
  /** sector as written, when no Schedule VII activity matches (imports) */
  sectorText?: string | null;
  sdgs?: number[];
  sourceUrl: string | null;
  isLocked?: boolean;
}

export interface ClientCsrFinancial {
  id: string;
  fy: string;
  obligationRs: string | null;
  budgetRs: string | null;
  spentRs: string | null;
  unspentRs: string | null;
  evidence: string | null;
  confidence: string | null;
  isLocked: boolean;
  updatedAt: string;
}

export interface ClientCorporateFinancial {
  id: string;
  fy: string;
  revenueRs: string | null;
  netProfitRs: string | null;
  paidUpCapitalRs: string | null;
  authorisedCapitalRs: string | null;
  netWorthRs: string | null;
  source: string | null;
  isLocked: boolean;
  updatedAt: string;
}

export interface ClientDetail extends Omit<ClientListItem, 'locations'> {
  approvedAt: string | null;
  approvedBy: Person | null;
  locations: ClientLocation[];
  technologies: ClientTechnology[];
  notes: ClientNote[];
  /** Present only with client_documents.read */
  documents?: ClientDocument[];
  /** Present only with client_programs.read */
  csrPrograms?: ClientCsrProgram[];
  /** Present only with client_financials.read */
  csrFinancials?: ClientCsrFinancial[];
  corporateFinancials?: ClientCorporateFinancial[];
  // CASPA ICP facts
  foundationName?: string | null;
  foundationWebsite?: string | null;
  isListed?: boolean | null;
  subCategory?: string | null;
  linkedinEmployees?: number | null;
  marketCapRs?: string | null;
}

export interface ClientInput {
  entityType?: ClientEntityType;
  name: string;
  shortName?: string | null;
  cin?: string | null;
  website?: string | null;
  linkedinUrl?: string | null;
  industryId?: string | null;
  categoryId?: string | null;
  employeeCount?: number | null;
  /** null with a count = picked from the count */
  employeeSizeId?: string | null;
  businessUnitId?: string | null;
  csrEligible?: boolean | null;
  /** PROJECT lookup ids — replaces the whole set */
  projectIds?: string[];
  foundationName?: string | null;
  foundationWebsite?: string | null;
  isListed?: boolean | null;
  subCategory?: string | null;
  linkedinEmployees?: number | null;
  marketCapRs?: number | null;
  groupName?: string | null;
  email?: string | null;
  phone?: string | null;
  ownership?: ClientOwnership | null;
  companyClass?: string | null;
  yearOfIncorporation?: number | null;
  csrRoleId?: string | null;
  /** only the government fields sent are saved */
  govt?: Partial<{
    level: GovtLevel | null;
    orgTypeId: string | null;
    parentClientId: string | null;
    nodalMinistryId: string | null;
    ministryName: string | null;
    departmentName: string | null;
    departmentCategory: DepartmentCategory | null;
    stateSkillBody: string | null;
    sector: string | null;
    skillFamily: string | null;
    isNational: boolean | null;
    schemeType: string | null;
    estimatedBudget: string | null;
    tenderPortal: string | null;
    tenderAuthority: string | null;
    priority: 'H' | 'M' | 'L' | null;
    digitalMaturity: string | null;
  }>;
}

export interface LocationInput {
  typeId?: string | null;
  name?: string | null;
  addressLine?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  country?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isPrimary?: boolean;
  dmEvidence?: string | null;
}

export interface ClientActivity {
  id: string;
  type: ClientActivityType;
  summary: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  actor: Person | null;
  spoc: Person | null;
  client?: NamedRef;
}

// ── spocs ────────────────────────────────────────────────────────────────────

export interface Spoc {
  id: string;
  /** the human behind this role — one person can be a SPOC at several clients */
  personId?: string | null;
  firstName: string;
  lastName: string | null;
  /** null when the caller lacks spocs.view_contact */
  email: string | null;
  phone: string | null;
  designation: string | null;
  department: string | null;
  linkedinUrl: string | null;
  seniority: string | null;
  totalExpYears: string | null;
  currentOrgExpYears: string | null;
  emailStatus: EmailStatus;
  validationScore: number | null;
  validationBand: ValidationBand | null;
  validatedAt: string | null;
  isPrimary: boolean;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  /** the roster carries a few client-level columns so the grid can show them without a second call */
  client: NamedRef & {
    company?: {
      industry: LookupRef | null;
      category: LookupRef | null;
      employeeSize: LookupRef | null;
      groupName: string | null;
      isListed: boolean | null;
      yearOfIncorporation: number | null;
      subCategory: string | null;
      /** filled in afterwards, only while the CIN Number column is shown */
      cin?: string | null;
    } | null;
    csr?: {
      latestFy: string | null;
      latestSpentRs: string | null;
      csrEligible: boolean | null;
      /** CASPA "CSR Category" band, "Authorised Category", "IT Expenses" */
      caspaCsrCategory?: string | null;
      authorisedCategory?: string | null;
      itExpenses?: string | null;
    } | null;
    /** list rows only: the client's main address (CASPA "State" / "Pincode" columns) */
    locations?: { state: string | null; city: string | null; pincode: string | null }[];
    /** SL14 — the latest year with an annual revenue figure (CASPA annual_revenue) */
    corporateFinancials?: { fy: string; revenueRs: string | null }[];
  };
  handler: Person;
  addedBy: Person;
  businessUnit: NamedRef;
  serviceLine: NamedRef;
  location: { id: string; name: string | null; city: string | null; state: string | null } | null;
  source: LookupRef | null;
  emailSource: LookupRef | null;
  salesStatus: LookupRef | null;
  /** where each contact field came from — { email: "apollo", linkedinUrl: "brightdata" } */
  fieldSources: Record<string, string> | null;
  reviewFlag: boolean;
  reviewReason: string | null;
  approvalStatus: SpocApprovalStatus;
  approvedAt: string | null;
  approvalNote: string | null;
  approvedBy: Person | null;
  /** sales marks */
  erp: string | null;
  dataFlag: SpocDataFlag | null;
  dataFlagAt: string | null;
  dataFlagBy: Person | null;
  /** one holder per SPOC */
  keyAccountUser: Person | null;
  /** lead qualification: NONE → MQL → SQL, and the "call today" flag */
  leadStage: LeadStage;
  /** latest call outcome (CASPA call_status) */
  callStatus?: import('./callPriority').CallStatus | null;
  callStatusAt?: string | null;
  lastCallAt?: string | null;
  /** list rows only: campaign reach per channel (CASPA's ticks under email / mobile) */
  reach?: import('@/features/campaigns/MessageLog').Reach;
  /** list rows only: the client's current Assigned Sales (CASPA column) */
  assignedSales?: { id: string; name: string }[];
  /** list rows only: comments on this SPOC — count + the newest (CASPA shows it inline) */
  comments?: { count: number; latest: { text: string; at: string; by: string } | null };
  openTasks?: number;
  /** list rows only: CASPA's own ids (Client ID / SPOC ID columns) */
  caspaId?: { spoc: number | null; client: number | null };
  /** list rows only: CASPA "Skilling Programs" / "Placement Execution" — how many on file (null = hidden) */
  programs?: { skilling: number | null; placement: number | null };
  /** list rows only: CASPA "Client Campaigns" / "SPOC Campaigns" — distinct campaigns that reached them */
  campaignsRun?: { client: number; spoc: number };
  /** CASPA "Distance (km)" from our nearest office */
  distanceKm?: string | null;
  leadStageAt: string | null;
  leadStageBy: Person | null;
  callPriority: boolean;
  callPriorityAt: string | null;
  /** campaign messages sent to this SPOC (CASPA's "WhatsApp Msgs" count) */
  _count?: { campaignRecipients: number };
  /** PROJECT lookup ids */
  projectIds: string[];
  projectSetAt: string | null;
  projectSetBy: Person | null;
  /** CASPA SPOC profile */
  phone2: string | null;
  phone3: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
  pincode: string | null;
  address: string | null;
  /** did the last call connect? */
  callConnected: boolean | null;
  roleCategory: LookupRef | null;
  decisionAuthority: LookupRef | null;
  orgType: LookupRef | null;
  revenueBand: LookupRef | null;
}

/** Paint-first: the per-row enrichment fetched by `spocsApi.rowExtras` after the table renders,
 *  then merged onto each row. Exactly the optional, list-only columns of {@link Spoc}. */
export type SpocRowExtras = Pick<
  Spoc,
  'reach' | 'assignedSales' | 'comments' | 'openTasks' | 'caspaId' | 'programs' | 'campaignsRun'
>;

export type LeadStage = 'NONE' | 'PRE_MQL' | 'MQL' | 'SQL';
export type SpocDataFlag = 'CONTACT_WRONG' | 'EMAIL_WRONG' | 'BOTH_WRONG';

export interface StatBucket {
  /** id / code; "_none" = not set */
  key: string;
  label: string;
  count: number;
}

export interface ClientStats {
  total: number;
  capped: boolean;
  spocs: number;
  keyAccounts: number;
  csrEligible: number;
  /** null when you may not see CSR figures */
  csrSpentRs: number | null;
  has: Record<'website' | 'linkedin' | 'cin' | 'spocs' | 'state', number> & {
    csrFigures: number | null;
  };
  by: Record<
    'status' | 'industry' | 'category' | 'state' | 'businessUnit' | 'entityType',
    StatBucket[]
  >;
}

export interface SpocStats {
  total: number;
  capped: boolean;
  clients: number;
  keyAccounts: number;
  flagged: number;
  withProjects: number;
  has: Record<'email' | 'phone' | 'linkedin' | 'designation' | 'salesStatus' | 'location', number>;
  by: Record<
    'salesStatus' | 'category' | 'state' | 'handler' | 'businessUnit' | 'approval' | 'band',
    StatBucket[]
  >;
}

export type SpocApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SpocAssignment {
  id: string;
  reason: string | null;
  assignedAt: string;
  endedAt: string | null;
  assignedTo: Person;
  assignedBy: Person;
}

export interface SpocDetail extends Spoc {
  validationChecks: Record<string, unknown> | null;
  assignments?: SpocAssignment[];
  /** the same person's roles at other clients (only clients you may see) */
  alsoWorksWith?: {
    id: string;
    designation: string | null;
    isActive: boolean;
    client: { id: string; name: string };
    serviceLine: { id: string; name: string };
  }[];
}

export interface SpocInput {
  clientId?: string;
  handlerId?: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  department?: string | null;
  linkedinUrl?: string | null;
  seniority?: string | null;
  totalExpYears?: number | null;
  currentOrgExpYears?: number | null;
  businessUnitId: string;
  serviceLineId: string;
  locationId?: string | null;
  sourceId?: string | null;
  emailSourceId?: string | null;
  salesStatusId?: string | null;
  isPrimary?: boolean;
  notes?: string | null;
  erp?: string | null;
  dataFlag?: SpocDataFlag | null;
  /** PROJECT lookup ids — replaces the whole set */
  projectIds?: string[];
  phone2?: string | null;
  phone3?: string | null;
  state?: string | null;
  district?: string | null;
  city?: string | null;
  pincode?: string | null;
  address?: string | null;
  callConnected?: boolean | null;
  roleCategoryId?: string | null;
  decisionAuthorityId?: string | null;
  orgTypeId?: string | null;
  revenueBandId?: string | null;
}

export interface BulkResult {
  updated: number;
  skipped: { id: string; reason: string }[];
}

// ── outreach + pipeline ──────────────────────────────────────────────────────

export type StepRunStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'DONE'
  | 'EMPTY'
  | 'FAILED'
  | 'STOPPED'
  | 'DISPATCH_FAILED'
  | 'TIMED_OUT';

export interface PipelineStep {
  id: string;
  key: string;
  label: string;
  target: 'CLIENT' | 'SPOC';
  uiOrder: number | null;
  userClientLimit: number | null;
  service: { code: string; name: string; isActive: boolean; lastHealthOk: boolean | null };
}

export interface StepRun {
  id: string;
  status: StepRunStatus;
  progress: number | null;
  note: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  howToContinue: string | null;
  costUsd: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  parentRunId: string | null;
  step: { id: string; key: string; label: string; target: 'CLIENT' | 'SPOC' };
  client: NamedRef;
  spoc: Person | null;
  requestedBy: Person;
  _count?: { childRuns: number; events: number };
}

export interface StepRunDetail extends StepRun {
  options: unknown;
  viewData: unknown;
  resultSummary: unknown;
  credits: Record<string, number> | null;
  events: {
    id: string;
    fromStatus: StepRunStatus | null;
    toStatus: StepRunStatus | null;
    message: string;
    createdAt: string;
  }[];
  /** lighter rows than the list — no client / SPOC / requester / cost */
  childRuns: Pick<StepRun, 'id' | 'status' | 'progress' | 'note' | 'createdAt' | 'step'>[];
  /** what this run put into the CRM (null for "Run all": see its child runs) */
  produced: RunProduced | null;
}

export interface RunProduced {
  clientId: string;
  spocs: (Person & {
    designation: string | null;
    approvalStatus: SpocApprovalStatus;
    validationScore: number | null;
    validationBand: ValidationBand | null;
    emailStatus: EmailStatus | null;
    change: 'added' | 'updated';
    /** fields this run filled in; "score" = validated */
    fields: string[];
  })[];
  documents: { id: string; type: string; fy: string; fileName: string | null }[];
  outreach: { id: string; spoc: Person; messages: number; firstSubject: string | null }[];
  programs: number;
  financials: number;
}

export type OutreachStatus = 'DRAFT' | 'REVIEWED' | 'SENT' | 'REPLIED' | 'NO_REPLY' | 'BOUNCED';

export interface OutreachMessage {
  id: string;
  sequenceNo: number;
  subject: string;
  body: string;
  editedAt: string | null;
  editedBy: Person | null;
  sentAt: string | null;
  sentBy: Person | null;
}

export interface OutreachPack {
  id: string;
  model: string | null;
  fileKey: string | null;
  createdAt: string;
  status: OutreachStatus;
  reviewedAt: string | null;
  reviewedBy: Person | null;
  outcomeNote: string | null;
  repliedAt: string | null;
  statusAt: string | null;
  statusBy: Person | null;
  client: NamedRef;
  spoc: Person & { designation: string | null; email: string | null };
  sourceRun: { id: string; step: { label: string } } | null;
  messages: OutreachMessage[];
}

export interface OutreachPackDetail extends OutreachPack {
  history: { id: string; type: string; summary: string; createdAt: string; actor: Person | null }[];
}

// ── running steps ────────────────────────────────────────────────────────────

export interface StartRunInput {
  stepKey: string;
  clientId: string;
  spocIds?: string[];
  businessUnitId?: string;
  serviceLineId?: string;
  /** run again although it was done recently (super admin / step_runs.rerun) */
  rerun?: boolean;
  /** forwarded to the engine; run_all: { steps[], dryRun, stepOptions{} } */
  options?: Record<string, unknown>;
}

export type StartedRun = Pick<StepRun, 'id' | 'status' | 'note' | 'createdAt' | 'parentRunId'> & {
  step: { id: string; key: string; label: string };
  duplicate: boolean;
};

export interface StepOverview {
  counts: {
    spocs: number;
    approvedSpocs: number;
    documents: number;
    financials: number;
    programs: number;
    outreachPacks: number;
    /** SPOCs this user handles (or sees through their team); the rest are other people's */
    mySpocs: number;
    myApprovedSpocs: number;
    othersSpocs: number;
  };
  /** may run a step again before its re-run date */
  canRerun: boolean;
  /** super admin / step_runs.unlimited: no run slots */
  unlimitedSlots: boolean;
  steps: StepOverviewRow[];
}

export type StepOverviewRow = Pick<
  PipelineStep,
  'id' | 'key' | 'label' | 'uiOrder' | 'userClientLimit'
> & {
  rerunAfterDays: number | null;
  service: { code?: string; name?: string; isActive: boolean; lastHealthOk: boolean | null };
  lastRun: Pick<
    StepRun,
    'id' | 'status' | 'progress' | 'note' | 'errorMessage' | 'createdAt' | 'finishedAt'
  > | null;
  /** last finished run that counts for this user (anyone's for client-level steps) */
  done: {
    runId: string;
    at: string;
    by: string;
    byMe: boolean;
    note: string | null;
    until: string;
  } | null;
  /** done recently with nothing new since — a re-run needs an admin */
  rerunBlocked: { message: string; until: string } | null;
  slots: RunSlot[];
};

// ── run slots ────────────────────────────────────────────────────────────────

export type QuotaPeriod = 'DAY' | 'WEEK' | 'MONTH';

export interface RunSlot {
  ruleId: string;
  stepId: string | null;
  stepLabel: string | null;
  appliesTo: 'USER' | 'ROLE' | 'EVERYONE';
  period: QuotaPeriod;
  max: number;
  used: number;
  left: number;
  resetsAt: string;
}

export interface RunQuota {
  id: string;
  period: QuotaPeriod;
  maxRuns: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  step: { id: string; key: string; label: string } | null;
  role: { id: string; name: string } | null;
  user: (Person & { email: string }) | null;
  createdBy: Person;
}

export interface RunQuotaInput {
  stepId?: string | null;
  roleId?: string | null;
  userId?: string | null;
  period: QuotaPeriod;
  maxRuns: number;
  isActive?: boolean;
}

/** viewData written by the CRM when it saved a run's results */
export interface RunViewData {
  conflicts?: {
    spocId: string;
    name: string;
    field: string;
    current?: string;
    proposed: unknown;
    source?: string | null;
    reason?: string;
  }[];
  skipped?: { kind: string; name?: string; reason: string; [k: string]: unknown }[];
  flaggedFigures?: { fy: string; reviewReason?: string; [k: string]: unknown }[];
  /** what the run did to each row (runs from 17 Nov 2026 on) */
  changes?: RunChange[];
}

export type RunChangeKind =
  | 'spocs'
  | 'offices'
  | 'financials'
  | 'programs'
  | 'documents'
  | 'outreach';
/** added = new row · updated = values changed · same = already there · kept = CRM value kept, engine said otherwise · locked = a person's value, not touched */
export type RunChangeType = 'added' | 'updated' | 'same' | 'kept' | 'locked';
export interface RunChange {
  kind: RunChangeKind;
  change: RunChangeType;
  id?: string | null;
  label: string;
  sub?: string | null;
  fields?: { field: string; from: string | null; to: string | null }[];
}

// ── integrations (admin) ─────────────────────────────────────────────────────

export interface IntegrationStep {
  id: string;
  key: string;
  label: string;
  target: 'CLIENT' | 'SPOC';
  uiOrder: number | null;
  userClientLimit: number | null;
  rerunAfterDays: number | null;
  isActive: boolean;
  config: Record<string, unknown> | null;
}

export interface IntegrationService {
  id: string;
  code: string;
  name: string;
  /** what this server calls: its env (baseUrlEnv) wins over the saved address */
  baseUrl: string | null;
  savedBaseUrl: string | null;
  baseUrlEnv: string | null;
  baseUrlFromEnv: boolean;
  outboundKeyEnv: string | null;
  outboundKeySet: boolean;
  inboundKeySet: boolean;
  scopes: string[];
  timeoutMins: number;
  maxDispatchTries: number;
  isActive: boolean;
  lastUsedAt: string | null;
  lastHealthAt: string | null;
  lastHealthOk: boolean | null;
  steps: IntegrationStep[];
}

export interface EngineHealth {
  ok: boolean;
  reachable: boolean;
  error: string | null;
  engine: {
    ok: boolean;
    worker: { online: boolean; ageSeconds: number | null };
    queued: number;
    keys: Record<string, boolean>;
    callbackKeySet: boolean;
    s3: boolean;
    limits: Record<string, string | null>;
    crmMode: boolean;
    version: string;
  } | null;
}

/** one FY of CSR figures, ₹ */
export interface CsrFinancialInput {
  fy: string;
  obligationRs?: number | null;
  budgetRs?: number | null;
  spentRs?: number | null;
  unspentRs?: number | null;
  evidence?: string | null;
}

/** one FY of company figures, ₹ */
export interface CorporateFinancialInput {
  fy: string;
  revenueRs?: number | null;
  netProfitRs?: number | null;
  paidUpCapitalRs?: number | null;
  authorisedCapitalRs?: number | null;
  netWorthRs?: number | null;
  source?: string | null;
}

/** CASPA's `filter_options`: the values the data actually holds, commonest first */
/** an uploaded client / SPOC id list (CASPA id_upload), kept a day */
export interface SpocIdListInfo {
  id: string;
  name: string;
  clients: number;
  spocs: number;
  expiresAt: string;
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}
export interface SpocFilterOptions {
  state: FilterOption[];
  district: FilterOption[];
  city: FilterOption[];
  seniority: FilterOption[];
  csrFy: FilterOption[];
  /** CASPA tbl_csr.csr_category bands */
  csrCategory: FilterOption[];
  /** CASPA's TOTAL: everything in your scope, before any filter */
  total: number;
  /** how big each segment tab is — a tab that would open empty says so before it is clicked */
  segments: { all: number; it: number; nonit: number; itexp: number; impl: number; donor: number };
}
