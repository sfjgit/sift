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
  /** SPOC id → its saved personalised mail set for this category */
  saved: Record<string, string>;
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
  /** CSR coverage track (CASPA outreach_track) */
  outreachTrack?: 'SKILLING' | 'PLACEMENT';
  /** path to a file sent with the mail (brochure / deck) */
  attachmentPath?: string;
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

/** E1 hub: a SPOC row of the channel / LinkedIn views */
export interface ChannelSpoc {
  id: string;
  firstName: string;
  lastName: string | null;
  designation: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  callStatus: string | null;
  client: {
    id: string;
    name: string;
    company: { category: { label: string } | null } | null;
    csr: { authorisedCategory: string | null; itExpenses: string | null } | null;
  };
  notesList: {
    content: string;
    createdAt: string;
    author?: { firstName: string; lastName: string | null };
  }[];
}
export interface ChannelList {
  counts: { both: number; email: number; wa: number; none: number };
  chan: string;
  page: number;
  pageSize: number;
  rows: (ChannelSpoc & {
    callEvents: { status: string; prevStatus: string | null; occurredAt: string }[];
    tasks: { title: string; dueAt: string | null; status: string }[];
    mails: number;
    /** the furthest mail stage reached: 0 First contact … 5, -1 never mailed */
    mailStage: number;
    lastMail: string | null;
    waSent: number;
    lastWa: string | null;
  })[];
}
export interface LinkedinList {
  counts: { has: number; none: number; activity: number };
  li: string;
  page: number;
  pageSize: number;
  rows: ChannelSpoc[];
}

/** S4.2 — CASPA parse_campaign_attachment: a Word / PDF file split into the main mail + FU1–5 */
export interface ParsedCampaignFile {
  stages: {
    stage: 'FRESH' | 'FU1' | 'FU2' | 'FU3' | 'FU4' | 'FU5';
    subject: string;
    body: string;
  }[];
  warnings: string[];
  extractedChars: number;
  hasTables: boolean;
  resolvedDate: string;
}
