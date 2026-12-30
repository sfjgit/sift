/** one SPOC as the pop-ups list it (Category Report, Client Summary) */
export interface SpocRow {
  id: string;
  name: string;
  designation: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  state: string | null;
  pincode: string | null;
  distanceKm: number | null;
  bu: string;
  sl: string;
  client: { id: string; name: string; category: string | null };
}
/** GET /spocs/client-summary/spocs: the flags stay true when the contact itself is hidden from this person */
export interface ClientSpocRow extends SpocRow {
  hasEmail: boolean;
  hasMobile: boolean;
}

/** GET /clients/:id/campaign-report: every e-mail campaign on the client, sent or planned */
export interface ClientCampaignReport {
  client: { name: string; category: string | null; csrSpentRs: number | null };
  campaigns: {
    id: string;
    name: string;
    /** names */
    spocs: string[];
    mails: number;
    /** main mail, FU1 … FU5 */
    stages: number[];
    statuses: Record<string, number>;
    senders: string[];
    first: string | null;
    last: string | null;
  }[];
  spocs: {
    id: string;
    name: string;
    designation: string | null;
    email: string | null;
    bu: string;
    sl: string;
    /** campaign ids */
    campaigns: string[];
    mails: number;
    stages: { n: number; last: string | null }[];
    last: string | null;
  }[];
}

/** GET /clients/:id/whatsapp: one row per message sent */
export interface ClientWhatsappRow {
  id: string;
  status: string;
  sentAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  phone: string | null;
  spoc: { id: string; name: string; designation: string | null; bu: string; sl: string };
  category: string | null;
  template: string | null;
  campaign: { id: string; name: string };
}
