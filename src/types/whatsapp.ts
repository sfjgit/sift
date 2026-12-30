/** an approved WhatsApp message a salesperson may send (CASPA wa_ajax=messages) */
export interface WaMessage {
  id: string;
  name: string;
  serviceLine: string | null;
  /** which BU's list it is for: B2B / B2I / B2G / ALL */
  bu?: string | null;
  category: string | null;
  summary: string | null;
  imageUrl: string | null;
  bookingUrl: string | null;
  /** sends left on the approved provider copies */
  room: number;
  template: {
    id: string;
    headerType: string | null;
    body: string;
    footer: string | null;
    buttons: unknown;
  } | null;
}

export type WaRefusalCode =
  | 'wrong_list'
  | 'no_number'
  | 'duplicate'
  | 'already_messaged'
  | 'no_room';

export interface WaSendResult {
  campaignId: string | null;
  total: number;
  accepted: number;
  refused: { spocId: string; name: string; code: WaRefusalCode; text: string }[];
}

/** CASPA "My Scheduled": one send (a WHATSAPP campaign) and where each contact stands */
export interface WaQueueSend {
  id: string;
  name: string;
  campaignNo: string | null;
  status: string;
  createdAt: string;
  createdBy: { id: string; firstName: string; lastName: string | null };
  waProgramme: { name: string } | null;
  recipients: {
    id: string;
    status: string;
    phone: string | null;
    sentAt: string | null;
    deliveredAt: string | null;
    repliedAt: string | null;
    spoc: {
      id: string;
      firstName: string;
      lastName: string | null;
      designation: string | null;
      client: { id: string; name: string };
    };
  }[];
}

/** WA Create Campaign (G2): the creator's approval chain — no Level 1 = one level only */
export interface WaCampInfo {
  l1: { id: string; name: string; self: boolean } | null;
  l2: { id: string; name: string; self: boolean } | null;
  max: number;
  aheadDays: number;
  canApprove: boolean;
}

export interface WaCampCreated {
  campaignId: string;
  campaignNo: string | null;
  message: string;
  count: number;
  skipped: { spocId: string; name: string; text: string }[];
  final: boolean;
  scheduledAt: string;
  l1: { name: string; status: string } | null;
  l2: { name: string; status: string } | null;
}

interface WaLevel {
  name: string | null;
  status: string;
  at: string | null;
  note: string | null;
}
/** a scheduled WhatsApp campaign and its 2-level approval (CASPA wa_campaign_approval + items) */
export interface WaApproval {
  id: string;
  /** email = made from an e-mail campaign (CASPA WAEM-…), sched = WhatsApp only */
  kind: 'sched' | 'email';
  /** a day's batch of a 🔁 daily plan */
  daily: boolean;
  messageId: string | null;
  campaignId: string;
  campaignNo: string | null;
  campaignName: string;
  campaignStatus: string;
  sentAt: string | null;
  message: string;
  scheduledAt: string;
  createdAt: string;
  createdBy: string | null;
  spocCount: number;
  status: 'pending' | 'approved' | 'rejected';
  level: number;
  myTurn: boolean;
  l1: WaLevel;
  l2: WaLevel;
  recipients: {
    spocId: string;
    clientId: string;
    client: string;
    category: string;
    /** SL5 — the SPOC's business unit (B2B/B2G/B2I) and service line (KAAS/TAAS/CSR/OEM) */
    bu?: string;
    sl?: string;
    name: string;
    designation: string;
    mobile: string;
    status: string;
  }[];
}

export interface WaDecision {
  status: 'pending' | 'approved' | 'rejected';
  next?: string;
  approved?: number;
  released?: number;
  rejected?: number;
}

/** G9 — GET /wa-campaigns/waem: a WhatsApp campaign made from an e-mail campaign */
export interface WaemRow {
  id: string;
  campaignId: string;
  campaignNo: string | null;
  /** as the WhatsApp Report names it (its Campaign filter) */
  name: string;
  email: { id: string; name: string } | null;
  category: string;
  message: string;
  scheduledAt: string;
  createdAt: string;
  createdBy: string;
  status: 'pending' | 'approved' | 'rejected';
  campaignStatus: string;
  l2: { name: string; status: string; at: string | null; note: string | null };
  contacts: number;
  approved: number;
  skipped: number | null;
  sentAt: string | null;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  failed: number;
  held: number;
  canDecide: boolean;
}
export interface Waem {
  rows: WaemRow[];
  isApprover: boolean;
  approvers: string[];
}

/** G10 — GET /wa-campaigns/botroom: the personal Bot Room */
export type WaBotState = 'working' | 'waiting' | 'idle' | 'alarm' | 'off';
export interface WaBotRoom {
  counters: {
    sentToday: number;
    deliveredToday: number;
    readToday: number;
    repliedToday: number;
    failedToday: number;
    /** WhatsApp replies of the last 7 days I can still answer */
    repliesToAnswer: number;
    campWaiting: number;
  };
  week: Record<string, number>;
  bots: Record<string, { state: WaBotState; metric: string; last: string; say: string }>;
  feed: { at: string; bot: string; icon: string; text: string; status: 'ok' | 'wait' | 'bad' }[];
}

/** G12 — the WhatsApp rules (GET/PUT /wa-campaigns/rules) */
export type WaPart =
  | 'status'
  | 'meet'
  | 'create'
  | 'send'
  | 'templates'
  | 'report'
  | 'waem'
  | 'botroom'
  | 'approvals';
export interface WaRules {
  off: WaPart[];
  full: string[];
  none: string[];
  maxClick: number;
  hideMsgs: string[];
  sunday: boolean;
  sendFrom: string;
  sendTo: string;
}
export interface WaRulesMine {
  none: boolean;
  off: WaPart[];
  hideMsgs: string[];
  send: { maxClick: number; sunday: boolean; sendFrom: string; sendTo: string } | null;
}
export interface WaRulesAll {
  rules: WaRules;
  parts: WaPart[];
  users: { id: string; name: string }[];
  messages: { id: string; name: string; serviceLine: string | null }[];
}

/** 🔁 daily plans (GET /wa-campaigns/plans): every day the next contacts of each list go for approval */
export type WaPlanStatus = 'active' | 'paused' | 'done' | 'stopped';
export interface WaPlan {
  id: string;
  message: string;
  perDay: number;
  from: string;
  to: string | null;
  time: string;
  status: WaPlanStatus;
  note: string | null;
  lastFor: string | null;
  stopWhenDone: boolean;
  createdAt: string;
  total: number;
  planned: number;
  leftOut: number;
  lists: { line: string; name: string; total: number; planned: number }[];
}
export type WaPlanShow = 'all' | 'planned' | 'waiting' | 'left';
export interface WaPlanDetail {
  total: number;
  shown: number;
  batches: {
    id: string;
    campaignId: string;
    name: string;
    title: string;
    scheduledAt: string;
    contacts: number;
    status: 'pending' | 'approved' | 'rejected';
    sentAt: string | null;
    waitingFor: string | null;
  }[];
  contacts: {
    spocId: string;
    clientId: string;
    client: string;
    name: string;
    designation: string;
    list: string;
    day: string | null;
    campaign: string | null;
    leftOut: string | null;
  }[];
}
export interface WaPlanInput {
  spocIds?: string[];
  /** every contact of the filters (the list's own query goes with it) */
  all?: boolean;
  more?: Partial<Record<'q' | 'inst' | 'cat' | 'type' | 'state' | 'des', string>>;
  programmeId: string;
  perDay: number;
  from: string;
  to: string | null;
  time: string;
  skipGot: boolean;
  stopWhenDone: boolean;
  /** only count them */
  dry?: boolean;
}
export interface WaPlanSaved {
  id: string | null;
  contacts: number;
  lists: { name: string; n: number }[];
  leftOut: { text: string; n: number }[];
  firstBatchFor: string;
  made: number;
}
