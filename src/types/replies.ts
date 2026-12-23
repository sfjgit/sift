// File: replies.ts
// Path: src/types/replies.ts
//
// CASPA 💬 replies inbox: replies to our campaigns, with what we sent, a draft, and the answer.

import type { NamedRef } from './api';

export type ReplyAnswerStatus = 'OPEN' | 'QUEUED' | 'SENT' | 'FAILED' | 'ANSWERED' | 'NO_REPLY';

export interface ReplyRow {
  eventId: string;
  at: string;
  channel: 'EMAIL' | 'WHATSAPP';
  text: string | null;
  subject: string | null;
  from: string | null;
  campaign: { id: string; name: string; createdBy: NamedRef | null };
  sent: { stage: string; at: string | null; subject: string | null; body: string | null; to: string | null; from: string | null };
  spoc: { id: string; name: string; designation: string | null; phone: string | null; email: string | null; owner: NamedRef | null };
  client: NamedRef;
  window: { closesAt: string | null; open: boolean } | null;
  status: ReplyAnswerStatus;
  answer: {
    id: string;
    status: ReplyAnswerStatus;
    draft: string | null;
    aiDrafted: boolean;
    draftedAt: string | null;
    sentText: string | null;
    queuedAt: string | null;
    sentAt: string | null;
    error: string | null;
    handledAt: string | null;
    handledBy: NamedRef | null;
  } | null;
}

export type ReplyFilter = 'open' | 'answerable' | 'queued' | 'done' | 'all';

export interface RepliesInbox {
  rows: ReplyRow[];
  counts: { all: number; open: number; answerable: number; queued: number; done: number; email: number; whatsapp: number };
}
