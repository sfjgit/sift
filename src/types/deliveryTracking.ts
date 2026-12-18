// File: deliveryTracking.ts
// Path: src/types/deliveryTracking.ts
//
// Delivery / Recruitment tracking — CASPA delivery_tracking_report.php. Planned vs achieved along
// the hiring pipeline, per person per ISO week.

import type { Person } from './api';

/** the six pipeline stages, in the order CASPA shows them */
export const DELIVERY_STAGES = [
  { key: 'profileSourcing', label: 'Profile Sourcing' },
  { key: 'clientSelection', label: 'Client Selection' },
  { key: 'clientSubmission', label: 'Client Submission' },
  { key: 'ndaReleased', label: 'NDA Released' },
  { key: 'candidateReachouts', label: 'Candidate Reachouts' },
  { key: 'closures', label: 'Closures' },
] as const;

export type DeliveryStageKey = (typeof DELIVERY_STAGES)[number]['key'];

/** the twelve stored counts — a `${stage}Planned` and `${stage}Achieved` for each stage */
export interface StageCounts {
  profileSourcingPlanned: number;
  profileSourcingAchieved: number;
  clientSelectionPlanned: number;
  clientSelectionAchieved: number;
  clientSubmissionPlanned: number;
  clientSubmissionAchieved: number;
  ndaReleasedPlanned: number;
  ndaReleasedAchieved: number;
  candidateReachoutsPlanned: number;
  candidateReachoutsAchieved: number;
  closuresPlanned: number;
  closuresAchieved: number;
}

export interface DeliveryRecord extends StageCounts {
  id: string;
  userId: string;
  year: number;
  month: number;
  week: number;
  crmUpdated: boolean;
  remarks: string | null;
  updatedAt: string;
  user: Person;
  createdBy: Person | null;
}

export interface DeliveryTotal {
  stage: DeliveryStageKey;
  planned: number;
  achieved: number;
  variance: number;
}

export interface DeliveryReport {
  records: DeliveryRecord[];
  totals: DeliveryTotal[];
  count: number;
  page: number;
  limit: number;
}

export interface DeliveryInput extends Partial<StageCounts> {
  userId?: string;
  year: number;
  month: number;
  week: number;
  crmUpdated?: boolean;
  remarks?: string | null;
}

export interface DeliveryReportParams {
  userId?: string;
  year?: number;
  month?: number;
  week?: number;
  page?: number;
  limit?: number;
}
