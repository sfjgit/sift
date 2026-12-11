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
  week: number;
  status: 'DRAFT' | 'SUBMITTED';
  updatedAt: string;
  businessUnit: NamedRef & { code: string | null };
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
  serviceLineData: Record<string, unknown> | null;
  remarks: string | null;
  closingNotes: Record<string, unknown> | null;
}

export interface MyWeek {
  year: number;
  week: number;
  readOnly: boolean;
  reviews: WeeklyReview[];
}

export interface TeamWeek {
  year: number;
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

export interface WeeklyReviewInput {
  businessUnitId: string;
  year: number;
  week: number;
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
