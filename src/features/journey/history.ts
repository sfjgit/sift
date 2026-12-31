// File: history.ts
// Path: src/features/journey/history.ts
//
// What the Client & SPOC history says, worked out from its events: the numbers, the stage, where it stands and the
// next step (CASPA cjStory / cjScope). Kept apart from the panel so the rules can be read on their own.

import { fmtDateTime } from '@/lib/format';
import type { ClientHistory, JourneyItem } from '@/types/journey';

export type KpiKey =
  | 'spocs'
  | 'contacted'
  | 'campaigns'
  | 'email'
  | 'opened'
  | 'clicked'
  | 'reply'
  | 'whatsapp'
  | 'wa_reply'
  | 'call'
  | 'meetings'
  | 'proposal';

const mail = (i: JourneyItem) => i.kind === 'mail' && !!i.msg?.sent;
const wa = (i: JourneyItem) => i.kind === 'wa' && !!i.msg?.sent;
const RULE: Partial<Record<KpiKey, (i: JourneyItem) => boolean>> = {
  email: mail,
  opened: i => mail(i) && i.msg!.opened,
  clicked: i => mail(i) && i.msg!.clicked,
  reply: i => i.kind === 'mail_reply',
  whatsapp: wa,
  wa_reply: i => i.kind === 'wa_reply',
  call: i => i.kind === 'call',
  meetings: i => i.kind === 'meeting',
  proposal: i => i.kind === 'proposal',
};
export const matchKind = (key: KpiKey, i: JourneyItem) => RULE[key]?.(i) ?? true;

/** something was sent to them, or they were called or met */
const touched = (i: JourneyItem) =>
  mail(i) || wa(i) || ['mail_reply', 'wa_reply', 'call', 'meeting', 'proposal', 'deal'].includes(i.kind); // prettier-ignore

export function kpisOf(d: ClientHistory, items: JourneyItem[] = d.items) {
  const n = (key: KpiKey) => items.filter(RULE[key]!).length;
  const mails = n('email');
  const opened = n('opened');
  const contacted = new Set(items.filter(i => i.spoc && touched(i)).map(i => i.spoc!.id)).size;
  const campaigns = new Set(items.filter(i => i.kind === 'mail').map(i => i.ref?.campaignId)).size;
  const rows: { key: KpiKey; n: number; label: string; what: string }[] = [
    { key: 'spocs', n: d.spocs.length, label: 'SPOCs', what: 'SPOCs' },
    { key: 'contacted', n: contacted, label: 'SPOCs contacted', what: 'SPOCs contacted' },
    { key: 'campaigns', n: campaigns, label: 'Campaigns', what: 'campaigns' },
    { key: 'email', n: mails, label: 'Mails sent', what: 'mails sent' },
    {
      key: 'opened',
      n: opened,
      label: `Opened (${mails ? `${Math.round((opened * 100) / mails)}%` : '-'})`,
      what: 'opened mails',
    },
    { key: 'clicked', n: n('clicked'), label: 'Clicked', what: 'clicked mails' },
    { key: 'reply', n: n('reply'), label: 'Email replies', what: 'email replies' },
    { key: 'whatsapp', n: n('whatsapp'), label: 'WhatsApp messages', what: 'WhatsApp messages' },
    { key: 'wa_reply', n: n('wa_reply'), label: 'WhatsApp replies', what: 'WhatsApp replies' },
    { key: 'call', n: n('call'), label: 'Calls', what: 'calls' },
    { key: 'meetings', n: n('meetings'), label: 'Meetings', what: 'meetings' },
    { key: 'proposal', n: n('proposal'), label: 'Proposals', what: 'proposals' },
  ];
  return rows;
}

/** the e-mail campaigns behind the "Campaigns" number, newest first */
export function campaignsOf(d: ClientHistory) {
  const by = new Map<string, JourneyItem[]>();
  for (const i of d.items)
    if ((i.kind === 'mail' || i.kind === 'mail_reply') && i.ref?.campaignId)
      by.set(i.ref.campaignId, [...(by.get(i.ref.campaignId) ?? []), i]);
  return [...by]
    .map(([id, xs]) => {
      const mails = xs.filter(i => i.kind === 'mail');
      const sent = mails.filter(mail);
      const dates = mails.map(i => i.at).sort();
      return {
        id,
        name: mails[0]?.msg?.campaign ?? 'Campaign',
        by: mails[0]?.by ?? null,
        date: dates[0] ?? xs[0]!.at,
        spocs: new Set(mails.map(i => i.spoc?.id)).size,
        sent: sent.length,
        delivered: sent.filter(i => i.msg!.delivered).length,
        opened: sent.filter(i => i.msg!.opened).length,
        clicked: sent.filter(i => i.msg!.clicked).length,
        replied: xs.length - mails.length,
        unsub: sent.filter(i => i.msg!.status === 'UNSUBSCRIBED').length,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** only these SPOCs: their people, events and meetings (client-level notes stay with the whole client) */
export const scopeTo = (d: ClientHistory, ids: Set<string>): ClientHistory => ({
  ...d,
  spocs: d.spocs.filter(s => ids.has(s.id)),
  items: d.items.filter(i => i.spoc && ids.has(i.spoc.id)),
  meetings: d.meetings.filter(m => m.spoc && ids.has(m.spoc.id)),
});

const BAD = /cancel|postpon|no.?show|resched|not.?happen|declin/i;
const HELD = /complet|done|held|happen|conduct|attend|success/i;

export function storyOf(d: ClientHistory) {
  const nowIso = new Date().toISOString();
  const has = (f: (i: JourneyItem) => boolean) => d.items.some(f);
  const past = d.items.filter(i => touched(i) && i.at <= nowIso).map(i => i.at).sort(); // prettier-ignore
  const oldest = (f: (i: JourneyItem) => boolean) =>
    d.items.filter(f).reduce<string | null>((x, i) => (!x || i.at < x ? i.at : x), null);

  const won = has(i => i.kind === 'deal');
  const proposal = has(i => i.kind === 'proposal');
  const meet = d.items
    .filter(i => i.kind === 'meeting')
    .reduce<JourneyItem | null>((x, i) => (!x || i.at > x.at ? i : x), null);
  const isMql = won || proposal || !!meet || has(i => i.kind === 'mql');
  const replied = has(i => i.kind === 'mail_reply' || i.kind === 'wa_reply');
  const isPre = isMql || replied;
  const opened = has(i => matchKind('opened', i) && mail(i));
  const contacted = isPre || has(touched);
  const cancelled = !won && BAD.test(meet?.status ?? '');

  const at = (s: string | null, or: string) => (s ? fmtDateTime(s) : or);
  const latest = d.items.find(i => i.kind !== 'change' && i.at <= nowIso) ?? d.items[0];
  const steps = [
    {
      name: 'Contacted',
      done: contacted,
      now: contacted && !isPre,
      sub: at(oldest(touched), 'not yet'),
      warn: false,
    },
    {
      name: 'Pre MQL',
      done: isPre,
      now: isPre && !isMql,
      sub: at(
        oldest(i => i.kind === 'mail_reply' || i.kind === 'wa_reply'),
        'replied'
      ),
      warn: false,
    },
    {
      name: 'MQL',
      done: isMql,
      now: isMql && !won,
      sub: meet ? `${fmtDateTime(meet.at)}${meet.status ? ` · ${meet.status}` : ''}` : 'meeting',
      warn: cancelled,
    },
    { name: 'SQL', done: won, now: won, sub: at(oldest(i => i.kind === 'deal'), 'deal closed'), warn: false }, // prettier-ignore
  ];
  const next = won
    ? '🎉 Deal closed — hand over to delivery and keep the relationship warm.'
    : cancelled
      ? '⚠ The meeting was cancelled — call the SPOC and book a new date.'
      : proposal
        ? 'Proposal sent — follow up with the SPOC for a decision.'
        : meet && HELD.test(meet.status ?? '')
          ? 'Meeting held — send the proposal.'
          : meet && meet.at > nowIso
            ? `Meeting booked for ${fmtDateTime(meet.at)} — prepare and attend.`
            : meet
              ? 'Meeting booked — confirm it happened and update its status.'
              : replied || isMql
                ? 'They replied — call them and book a meeting.'
                : opened
                  ? 'They opened the mail — follow up with a call or WhatsApp.'
                  : contacted
                    ? 'Contacted, no response yet — try a call or WhatsApp.'
                    : d.spocs.length
                      ? 'Not contacted yet — start with a mail or a call.'
                      : 'No SPOC here yet — add a SPOC for this client.';
  return {
    steps,
    warn: cancelled,
    next,
    badge: won ? 'SQL · deal closed' : isMql ? 'MQL' : isPre ? 'Pre MQL' : contacted ? 'Contacted' : 'Not contacted yet', // prettier-ignore
    now: latest
      ? `${latest.title}${latest.spoc ? ` — ${latest.spoc.name}` : ''}, ${fmtDateTime(latest.at)}`
      : 'Nothing has happened with these SPOCs yet.',
    first: past[0] ?? null,
    last: past[past.length - 1] ?? null,
  };
}
