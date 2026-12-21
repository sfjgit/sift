/** an approved WhatsApp message a salesperson may send (CASPA wa_ajax=messages) */
export interface WaMessage {
  id: string;
  name: string;
  serviceLine: string | null;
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
