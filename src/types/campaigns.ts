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

export interface CampaignListItem {
  id: string;
  name: string;
  channel: CampaignChannel;
  stage: CampaignStage;
  status: CampaignStatus;
  scheduledAt: string | null;
  dispatchedAt: string | null;
  dispatchedCount: number;
  createdAt: string;
  createdBy: Person;
  _count: { recipients: number };
}

export interface CampaignDetail {
  id: string;
  name: string;
  channel: CampaignChannel;
  stage: CampaignStage;
  status: CampaignStatus;
  audience: Record<string, unknown>;
  subject: string | null;
  body: string;
  scheduledAt: string | null;
  dispatchedAt: string | null;
  dispatchedCount: number;
  createdAt: string;
  createdBy: Person;
  /** how many recipients are at each status */
  recipients: Partial<Record<RecipientStatus, number>>;
}

export interface CampaignInput {
  name: string;
  channel: CampaignChannel;
  stage: CampaignStage;
  audience: Record<string, unknown>;
  subject?: string | null;
  body: string;
  scheduledAt?: string | null;
  status?: 'DRAFT' | 'SCHEDULED';
}

export type { NamedRef };

/** one campaign message sent to a SPOC, with its provider events — the message log */
export interface SpocMessage {
  id: string;
  status: RecipientStatus;
  email: string | null;
  phone: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  openedAt: string | null;
  repliedAt: string | null;
  lastEventAt: string | null;
  campaign: {
    id: string;
    name: string;
    channel: CampaignChannel;
    stage: CampaignStage;
    subject: string | null;
  };
  events: { type: string; at: string }[];
}
