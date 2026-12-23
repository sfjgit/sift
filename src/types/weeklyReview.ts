// File: weeklyReview.ts
// Path: src/types/weeklyReview.ts
//
// Weekly Plan & Review — CASPA meeting_review_form.php. One per person, per BU, per ISO week.

import type { NamedRef, Person } from './api';

/** the eight metrics a rep reports — the same shape for "this week" and "next week" */
export interface WeekMetrics {
  virtualMeetings: number;
  inpersonMeetings: number;
  emailsPlanned: number;
  dataGrabbing: number;
  proposalSubmittedNo: number;
  proposalSubmittedRs: number | string;
  proposalClosedNo: number;
  proposalClosedRs: number | string;
}

export interface WeeklyReview {
  id: string;
  userId: string;
  year: number;
  month: number;
  week: number;
  status: 'DRAFT' | 'SUBMITTED';
  updatedAt: string;
  businessUnit: NamedRef & { code: string | null };
  /** B2B is reviewed per service line (CSR / KaaS / TaaS); B2I / B2G have none */
  serviceLineId: string | null;
  serviceLine: (NamedRef & { code: string | null }) | null;
  user: Person;
  // this week
  virtualMeetings: number;
  inpersonMeetings: number;
  emailsPlanned: number;
  dataGrabbing: number;
  proposalSubmittedNo: number;
  proposalSubmittedRs: string;
  proposalClosedNo: number;
  proposalClosedRs: string;
  // next week
  nextVirtualMeetings: number;
  nextInpersonMeetings: number;
  nextEmailsPlanned: number;
  nextDataGrabbing: number;
  nextProposalSubmitNo: number;
  nextProposalSubmitRs: string;
  nextProposalCloseNo: number;
  nextProposalCloseRs: string;
  serviceLineData: ServiceLineData | null;
  remarks: string | null;
  closingNotes: Record<string, unknown> | null;
}

/**
 * The week's narrative consolidation — CASPA's "Overall Sales Discipline" (section A) and
 * "Closing Questions" (section H). Stored once per week in `closingNotes`. All fields optional
 * strings so a partially-filled form round-trips cleanly.
 */
export interface Consolidation {
  // ── Sales discipline ──
  /** Q1 outreach volume, last 5 days */
  emailsSent?: string;
  callsMade?: string;
  linkedinConnects?: string;
  meetingsFixed?: string;
  /** Q2 conversion ratios (%) */
  outreachToResponse?: string;
  responseToMeeting?: string;
  meetingToProposal?: string;
  /** Q3 */
  serviceLineAnalysis?: string;
  /** Q4 pipeline value vs last Friday */
  pipelineAbsoluteRs?: string;
  pipelineGrowthPct?: string;
  /** Q5 */
  topDeals?: string;
  // ── Closing questions ──
  marketLearning?: string;
  ceoIntervention?: string;
  dealBlockers?: string;
  introductionsDeployment?: string;
  /** commitment for next 5 working days */
  commitOutreach?: string;
  commitMeetings?: string;
  commitPipelineRs?: string;
}

export interface ConsolidationInput {
  year: number;
  month: number;
  week: number;
  closingNotes: Consolidation | null;
}

export interface MyWeek {
  year: number;
  month: number;
  week: number;
  readOnly: boolean;
  reviews: WeeklyReview[];
}

export interface TeamWeek {
  year: number;
  month: number;
  week: number;
  reviews: WeeklyReview[];
  total: {
    virtualMeetings: number;
    inpersonMeetings: number;
    emailsPlanned: number;
    dataGrabbing: number;
    proposalSubmittedNo: number;
    proposalSubmittedRs: number;
    proposalClosedNo: number;
    proposalClosedRs: number;
  };
  /** team members who have not filed this week */
  missing: Person[];
}

/** one service line's share of a BU's week — the eight metrics, as entered (strings tolerated) */
export interface ServiceLineSplitRow {
  virtualMeetings?: number;
  inpersonMeetings?: number;
  emailsPlanned?: number;
  dataGrabbing?: number;
  proposalSubmittedNo?: number;
  proposalSubmittedRs?: number;
  proposalClosedNo?: number;
  proposalClosedRs?: number;
}

/** serviceLineData = { "<serviceLineId>": { …the eight metrics } } */
export type ServiceLineData = Record<string, ServiceLineSplitRow>;

export interface WeeklyReviewInput {
  businessUnitId: string;
  serviceLineId?: string | null;
  year: number;
  month: number;
  week: number;
  serviceLineData?: ServiceLineData | null;
  virtualMeetings: number;
  inpersonMeetings: number;
  emailsPlanned: number;
  dataGrabbing: number;
  proposalSubmittedNo: number;
  proposalSubmittedRs: number;
  proposalClosedNo: number;
  proposalClosedRs: number;
  nextVirtualMeetings: number;
  nextInpersonMeetings: number;
  nextEmailsPlanned: number;
  nextDataGrabbing: number;
  nextProposalSubmitNo: number;
  nextProposalSubmitRs: number;
  nextProposalCloseNo: number;
  nextProposalCloseRs: number;
  remarks?: string | null;
  status?: 'DRAFT' | 'SUBMITTED';
}

/** a (year, month) that has review data, with how many rows — for the period picker */
export interface WeeklyPeriod {
  year: number;
  month: number;
  count: number;
}
