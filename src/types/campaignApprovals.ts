// File: campaignApprovals.ts
// Path: src/types/campaignApprovals.ts
//
// /campaign-approvals — CASPA ✅ Campaign Approvals (4 levels, SPOC by SPOC).

export interface ApprovalLevel {
  n: 1 | 2 | 3 | 4;
  user: string;
  status: string; // waiting | pending | approved | rejected | skipped
  at: string | null;
  note: string | null;
}
export interface ApprovalHistory {
  level: number;
  action: 'approved' | 'rejected' | 'restored';
  user: string;
  at: string;
  comment: string;
}
export interface ApprovalRecipient {
  spocId: string;
  name: string;
  designation: string;
  email: string | null;
  clientId: string;
  client: string;
  clientCategory: string;
  /** SL5 — the SPOC's business unit and service line */
  bu?: string;
  sl?: string;
  assignedSales: string;
  approvalStatus: string;
  sendStatus: string | null;
  segments: string[];
  history: ApprovalHistory[];
  l2By: string;
  l2Wait: string;
  canTick: boolean;
  canRestore: boolean;
}
export interface ApprovalRow {
  id: string;
  campaignId: string;
  name: string;
  title: string;
  serviceLine: string;
  /** BG20: approved after its send time with mail still waiting → the next weekday slot */
  slot?: {
    passed: boolean;
    at: string | null;
    suggested: { date: string; time: string } | null;
  } | null;
  canReslot?: boolean;
  /** BG16: 'B2G' = follows the B2G chain; null = the service-line chain */
  businessUnit?: string | null;
  category: string | null;
  createdBy: string;
  createdById: string;
  submittedAt: string;
  sendAt: string | null;
  sender: string | null;
  templateType: string;
  templateName: string | null;
  status: 'pending' | 'approved' | 'rejected';
  imported: boolean;
  oneLevel: boolean;
  stage: number;
  levels: ApprovalLevel[];
  spocCount: number;
  salesOnly: boolean;
  l2DoneByMe: boolean;
  myTurn: boolean;
  actLevel: number;
  comments: (Omit<ApprovalHistory, 'at'> & { at: string; spocCount: number })[];
  recipientsTotal: number;
  recipients: ApprovalRecipient[];
}
export interface ApprovalList {
  rows: ApprovalRow[];
  me: {
    id: string;
    name: string;
    isL4: boolean;
    isL34: boolean;
    admin: boolean;
    segments: boolean;
  };
  pendingDates: { date: string; n: number }[];
}
export interface ApprovalSummary {
  id: string;
  status: string;
  stage: number;
  l1: string | null;
  l1Status: string;
  l2: string;
  l2Status: string;
  l3: string | null;
  l3Status: string;
  l4: string | null;
  l4Status: string;
  imported?: boolean;
}
/** BG16 / BG17 / BG18 — a business unit with its own chain (CASPA's $B2G_APPR_* lists) */
export interface ApprovalBuRule {
  businessUnit: 'B2G';
  /** level 1: { creatorUserId: peerUserId } */
  peers: Record<string, string>;
  l2UserId: string | null;
  l3UserId: string | null;
  l4UserId: string | null;
  /** only these start the BU's campaigns; empty = anyone */
  creatorIds: string[];
  /** an approver idle this long is passed over (never the last level); 0 = never */
  escalateMinutes: number;
}

export interface ApprovalRules {
  chains: { creatorId: string | null; l1UserId: string | null; l4UserId: string }[];
  lines: { serviceLine: 'CSR' | 'KaaS' | 'TaaS'; l3UserId: string | null; salesLevel: boolean }[];
  /** omitted on save = left as they are */
  buRules?: ApprovalBuRule[];
  names: Record<string, string>;
}
