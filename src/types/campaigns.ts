// File: campaigns.ts
// Path: src/types/campaigns.ts
//
// Lead qualification + campaigns. We own the campaign; n8n runs it; the provider reports back.

import type { NamedRef, Person } from './api';
import type { LeadStage } from './crm';

export type { LeadStage };

export type CampaignChannel = 'EMAIL' | 'WHATSAPP';
export type CampaignStage = 'FRESH' | 'FU1' | 'FU2' | 'FU3' | 'FU4' | 'FU5';
export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'DONE' | 'CANCELLED';
/** CSR coverage track a campaign runs under (CASPA outreach_track) */
export type OutreachTrack = 'SKILLING' | 'PLACEMENT';
export type RecipientStatus =
  | 'PENDING'
  | 'QUEUED'
  | 'SENT'
  | 'DELIVERED'
  | 'OPENED'
  | 'CLICKED'
  | 'REPLIED'
  | 'BOUNCED'
  | 'FAILED'
  | 'UNSUBSCRIBED';

/** one stage's text — a campaign carries up to six */
export interface CampaignMessage {
  stage: CampaignStage;
  subject: string | null;
  body: string;
}

export interface CampaignListItem {
  id: string;
  name: string;
  campaignNo: string | null;
  channel: CampaignChannel;
  status: CampaignStatus;
  scheduledAt: string | null;
  dispatchedAt: string | null;
  dispatchedCount: number;
  createdAt: string;
  createdBy: Person;
  _count: { recipients: number; messages: number };
}

export interface CampaignDetail {
  id: string;
  name: string;
  campaignNo: string | null;
  channel: CampaignChannel;
  status: CampaignStatus;
  audience: Record<string, unknown>;
  /** the whole sequence — one message per stage */
  messages: CampaignMessage[];
  template: { id: string; name: string } | null;
  skipAlreadyCampaigned: boolean;
  scheduledAt: string | null;
  /** CSR coverage track (CASPA outreach_track); null = not a CSR campaign */
  outreachTrack: OutreachTrack | null;
  /** path to a file sent with the mail (brochure / deck); the file lives in S3 / n8n */
  attachmentPath: string | null;
  dispatchedAt: string | null;
  dispatchedCount: number;
  createdAt: string;
  createdBy: Person;
  /** recipients at each status, overall and per stage */
  recipients: {
    total: Partial<Record<RecipientStatus, number>>;
    byStage: Partial<Record<CampaignStage, Partial<Record<RecipientStatus, number>>>>;
  };
}

export interface CampaignInput {
  name: string;
  channel: CampaignChannel;
  audience: Record<string, unknown>;
  /** write the whole sequence at once */
  messages: CampaignMessage[];
  templateId?: string | null;
  skipAlreadyCampaigned?: boolean;
  scheduledAt?: string | null;
  status?: 'DRAFT' | 'SCHEDULED';
  outreachTrack?: OutreachTrack | null;
  attachmentPath?: string | null;
}

/** a reusable Fresh + FU1..FU5 sequence */
export interface CampaignTemplate {
  id: string;
  name: string;
  channel: CampaignChannel;
  isActive: boolean;
  createdAt: string;
  createdBy: Person;
  messages: CampaignMessage[];
}

export type { NamedRef };

/** one campaign message sent to a SPOC, with its provider events — the message log */
export interface SpocMessage {
  id: string;
  status: RecipientStatus;
  email: string | null;
  phone: string | null;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
  openedAt: string | null;
  repliedAt: string | null;
  lastEventAt: string | null;
  stage: CampaignStage;
  senderEmail: string | null;
  /** what was actually sent at this stage (HTML for email, text for WhatsApp) */
  subject?: string | null;
  body?: string | null;
  campaign: {
    id: string;
    name: string;
    channel: CampaignChannel;
    campaignNo: string | null;
    createdBy?: { id: string; name: string } | null;
    /** WhatsApp: the approved message it was (CASPA wa_history), so it can be shown as it arrived */
    wa?: {
      id: string;
      name: string;
      serviceLine: string | null;
      recordType: string | null;
      imageUrl: string | null;
      headerType: string | null;
      footer: string | null;
      buttons: unknown;
    } | null;
  };
  events: { type: string; at: string; text?: string | null; subject?: string | null; reason?: string | null }[];
}

/** CASPA client_campaigns + client_wa */
export interface ClientCampaigns {
  campaigns: {
    id: string; name: string; channel: CampaignChannel; campaignNo: string | null; status: string;
    spocs: number; messages: number; delivered: number; opened: number; replied: number; failed: number;
    senders: string[]; first: string | null; last: string | null;
  }[];
  spocs: {
    id: string; name: string; designation: string | null; email: number; wa: number;
    delivered: number; opened: number; replied: number; last: string | null;
  }[];
}
