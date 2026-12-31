export type JourneyKind =
  | 'mail'
  | 'mail_reply'
  | 'wa'
  | 'wa_reply'
  | 'call'
  | 'task'
  | 'comment'
  | 'mql'
  | 'meeting'
  | 'proposal'
  | 'deal'
  | 'change';

export interface JourneyItem {
  id: string;
  at: string;
  kind: JourneyKind;
  spoc: { id: string; name: string } | null;
  by: string | null;
  title: string;
  detail: string | null;
  status: string | null;
  ref?: {
    campaignId?: string;
    taskId?: string;
    channel?: 'EMAIL' | 'WHATSAPP';
    mqlId?: string;
    mqlFile?: 'sift' | 'caspa' | null;
  };
  /** a mail or a WhatsApp: what the history counts by (a queued one is not a sent one) */
  msg?: {
    campaign: string;
    sent: boolean;
    delivered: boolean;
    opened: boolean;
    clicked: boolean;
    status: string;
  };
}

export interface JourneyMeeting {
  id: string;
  at: string;
  spoc: { id: string; name: string } | null;
  mode: string | null;
  status: string | null;
  proposal: string | null;
  amountRs: number | null;
  addedBy: string | null;
  takenBy: string | null;
  remarks: string | null;
}

/** GET /clients/:id/history — CASPA "Client & SPOC history" */
export interface ClientHistory {
  client: {
    id: string;
    name: string;
    category: string | null;
    industry: string | null;
    csrCategory: string | null;
    place: string | null;
    sales: string[];
    assignedTo: string[];
    /** only for people who may see client figures */
    money?: {
      csrSpentRs: number | null;
      csrFy: string | null;
      itExpenses: string | null;
      authorisedCategory: string | null;
      paidUpRs: number | null;
      authorisedRs: number | null;
    };
  };
  spocs: {
    id: string;
    name: string;
    designation: string | null;
    leadStage: string;
    callStatus: string | null;
    events: number;
    email: string | null;
    phone: string | null;
    linkedin: string | null;
    state: string | null;
    bu: string;
    sl: string;
    owner: string | null;
  }[];
  totals: Record<JourneyKind, number>;
  items: JourneyItem[];
  meetings: JourneyMeeting[];
}

/** GET /spocs/:id/journey — CASPA lead journey */
export interface SpocJourney {
  spoc: {
    id: string;
    name: string;
    designation: string | null;
    email: string | null;
    phone: string | null;
    client: { id: string; name: string };
    owner: string | null;
    callStatus: string | null;
  };
  stage: 'NONE' | 'PRE_MQL' | 'MQL' | 'SQL';
  manualStage: { stage: string; at: string | null } | null;
  milestones: {
    firstMail: string | null;
    firstWhatsapp: string | null;
    firstReply: string | null;
    firstCall: string | null;
    firstMql?: string | null;
    firstMeeting: string | null;
    firstHeldMeeting: string | null;
    firstProposal: string | null;
    firstDeal: string | null;
  };
  totals: Record<JourneyKind, number>;
  items: JourneyItem[];
}
