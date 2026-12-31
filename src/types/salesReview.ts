// File: salesReview.ts
// Path: src/types/salesReview.ts
//
// GET /sales-review — CASPA SPOC Sales Review (sales person × sales status pivot).

export type MeetKey =
  | 'planned'
  | 'planned_mql'
  | 'completed'
  | 'completed_mql'
  | 'proposal_discussion'
  | 'proposal_submitted';

export interface SalesReviewRow {
  id: string;
  name: string;
  manager: string;
  counts: Record<string, number>;
  total: number;
  meet: Record<MeetKey, number>;
}

export interface SalesReview {
  wide: boolean;
  cols: string[];
  rows: SalesReviewRow[];
  grand: { counts: Record<string, number>; total: number; meet: Record<string, number> };
  cards: { clients: number; total: number; updated: number; unupdated: number };
  options: {
    sales: { id: string; label: string; mgr: string | null }[];
    manager: { id: string; label: string }[];
    serviceLine: string[];
    salesStatus: { id: string; label: string }[];
    /** `bus`: the business units whose clients use the category */
    clientCategory: { id: string; label: string; bus: string[] }[];
    accreditation: string[];
    departmentCategory: string[];
  };
}

export interface DrillSpoc {
  id: string;
  client_id: string;
  client: string;
  spoc: string;
  designation: string;
  phone: string;
  email: string;
  sales_status: string;
  call_status: string | null;
  connected: boolean | null;
  call_at: string | null;
  worked_at: string | null;
  added_by: string;
  counted_for: string | null;
  sl: string;
}
export interface DrillMeeting {
  id: string;
  title: string;
  at: string | null;
  client_id: string;
  client: string;
  spoc_id: string;
  spoc: string;
  designation: string;
  meeting_status: string | null;
  proposal_status: string | null;
  amount: string | null;
  created_by: string;
  sl: string;
}
export interface DrillClient {
  client_id: string;
  client: string;
  spocs: number;
}
export type SalesReviewDrill =
  | { kind: 'spocs'; total: number; rows: DrillSpoc[] }
  | { kind: 'meetings'; total: number; rows: DrillMeeting[] }
  | { kind: 'clients'; total: number; rows: DrillClient[] };
