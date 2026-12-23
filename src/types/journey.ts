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
}

/** GET /clients/:id/history — CASPA "Client & SPOC history" */
export interface ClientHistory {
  client: { id: string; name: string };
  spocs: {
    id: string;
    name: string;
    designation: string | null;
    leadStage: string;
    callStatus: string | null;
    events: number;
  }[];
  totals: Record<JourneyKind, number>;
  items: JourneyItem[];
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
