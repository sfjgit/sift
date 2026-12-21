// File: campaignAssign.ts
// Path: src/types/campaignAssign.ts
//
// E4 Create & Assign Campaign (backend src/controller/campaignAssign.controller.ts).

export type AssignCategory = 'CSR' | 'KaaS' | 'TaaS';
export type AssignMode = 'template' | 'personal' | 'manual';

export interface AssignMeta {
  today: string;
  date: string;
  autoTime: string;
  limits: { perSender: number; perCompany: number; repeatGapDays: number };
  templates: {
    id: string;
    name: string;
    serviceLine: string | null;
    category: string | null;
    designationGroup: string | null;
    stages: number;
  }[];
  holidays: { date: string; name: string | null }[];
  senders: { email: string; domain: string; used: number; room: number }[];
}

export interface AssignReason {
  key: string;
  reason: string;
  count: number;
  names: string[];
  campaigns: string[];
}

export interface AssignCheck {
  ok: number;
  blocks: Record<string, string>;
  reasons: AssignReason[];
  dateBlocked: string | null;
}

export interface AssignResult {
  campaign: { id: string; name: string; date: string; time: string } | null;
  assigned: number;
  message?: string;
  perSender?: Record<string, number>;
  reasons: AssignReason[];
  blocks: Record<string, string>;
  skipped: { sender: number; domain: number; consecutive: number; sameSender: number } | null;
  skipText: string[];
}

export interface AssignBody {
  spocIds: string[];
  date: string;
  category: AssignCategory;
  resend?: boolean;
  mode: AssignMode;
  time?: string;
  templateType?: 'generic' | 'personal';
  templateId?: string;
  messages?: { stage: string; subject?: string; body: string }[];
}

/** E5: a sender mailbox (CASPA tbl_domain_data) — no password in sift */
export interface SenderMailbox {
  id: string;
  email: string;
  domain: string;
  ownerId: string | null;
  owner: string | null;
  businessUnit: string | null;
  serviceLine: string | null;
  templateType: string | null;
  health: string | null;
  isActive: boolean;
  legacyCaspaId: number | null;
  createdAt: string;
}
