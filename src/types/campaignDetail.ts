// CASPA 📣 Campaign detail
export interface CampaignResults {
  rows: number;
  pending: number;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  replied: number;
  bounced: number;
  failed: number;
  unsub: number;
}
export interface CampaignDetail {
  id: string;
  name: string;
  meta: {
    no: string | null;
    channel: 'EMAIL' | 'WHATSAPP';
    status: string;
    scheduledAt: string | null;
    dispatchedAt: string | null;
    firstSent: string | null;
    lastSent: string | null;
    createdBy: string | null;
    createdAt: string;
    template: string | null;
    programme: string | null;
    category: string | null;
    serviceLine: string | null;
    senders: string[];
    spocs: number;
  };
  totals: CampaignResults & { clickEvents: number };
  byStage: (CampaignResults & { stage: string; label: string })[];
  stages: { stage: string; label: string; subject: string; body: string }[];
  source: 'template' | 'sent_mail' | '';
  links: {
    url: string;
    text: string;
    kind: 'web' | 'meeting' | 'email' | 'phone' | 'unsubscribe';
    stages: string[];
  }[];
  scope: 'all' | 'mine';
  truncated: boolean;
  recipients: {
    id: string;
    stage: string;
    status: string;
    email: string | null;
    phone: string | null;
    sentAt: string | null;
    openedAt: string | null;
    repliedAt: string | null;
    spoc: { id: string; name: string; designation: string | null };
    client: { id: string; name: string };
  }[];
}
