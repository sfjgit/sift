// File: LeadBits.tsx
// Path: src/features/leads/LeadBits.tsx
//
// The cells the three lead tables share (Leads, 📞 Added, 🎯 B2G PreMQL), after CASPA's Pre MQL pop-up:
// client and SPOC names that open their history, and the journey Pre MQL → MQL → SQL with the latest
// activity and the team's last comment under it.

import { fmtDateTime, fmtInr } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LeadRow } from '@/types/callPriority';

export type OpenHistory = (h: { kind: 'client' | 'spoc'; id: string; name: string }) => void;

const LINK = 'text-left text-blue-700 hover:underline dark:text-blue-400';
const SUB = 'text-[11px] text-muted-foreground';

export function ClientCell({
  c,
  onOpen,
}: {
  c: { id: string; name: string };
  onOpen: OpenHistory;
}) {
  return (
    <button
      type="button"
      title="Client & SPOC history"
      className={cn(LINK, 'max-w-60 font-semibold')}
      onClick={() => onOpen({ kind: 'client', id: c.id, name: c.name })}
    >
      {c.name}
    </button>
  );
}

export function SpocCell({
  s,
  onOpen,
}: {
  s: { id: string; name: string; designation: string | null };
  onOpen: OpenHistory;
}) {
  return (
    <>
      <button
        type="button"
        title="Everything that happened with this SPOC"
        className={LINK}
        onClick={() => onOpen({ kind: 'spoc', id: s.id, name: s.name })}
      >
        {s.name}
      </button>
      <div className={cn(SUB, 'max-w-48 truncate')} title={s.designation ?? ''}>
        {s.designation}
      </div>
    </>
  );
}

export function ContactCell({ email, phone }: { email: string | null; phone: string | null }) {
  return (
    <>
      {email ? (
        <a href={`mailto:${email}`} className="block w-52 break-words hover:underline">
          {email}
        </a>
      ) : (
        '—'
      )}
      <div className={SUB}>{phone}</div>
    </>
  );
}

export function PersonChip({ name, title }: { name: string; title?: string }) {
  return (
    <span
      className="mr-1 inline-block max-w-36 truncate rounded-full bg-muted px-2 py-px align-bottom text-xs whitespace-nowrap"
      title={title ? `${name} — ${title}` : name}
    >
      {name}
    </span>
  );
}

/** CASPA's path(): the stages reached, the latest activity, the last comment */
export function JourneyPath({ l }: { l: LeadRow }) {
  const steps = [
    { label: 'Pre MQL', done: true, title: 'Came back: email / WhatsApp / call' },
    { label: 'MQL', done: l.stage !== 'PRE_MQL', title: 'Meeting booked' },
    { label: 'SQL', done: l.stage === 'SQL', title: 'Deal closed' },
  ];
  const worth = [
    l.meetings > 0 && `${l.meetings} meeting${l.meetings === 1 ? '' : 's'}`,
    l.proposals > 0 && `${l.proposals} proposal${l.proposals === 1 ? '' : 's'}`,
    l.revenueRs > 0 && fmtInr(l.revenueRs),
  ].filter(Boolean);
  return (
    <div className="space-y-0.5">
      <div className="flex gap-1 whitespace-nowrap">
        {steps.map(s => (
          <span
            key={s.label}
            title={s.title}
            className={cn(
              'rounded-full px-2 py-px text-[11px] font-bold',
              !s.done
                ? 'bg-muted text-muted-foreground'
                : s.label === 'SQL'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
            )}
          >
            {s.label}
          </span>
        ))}
      </div>
      {l.activity && (
        <div className={cn(SUB, 'max-w-64')} title="Latest activity">
          {l.activity.what}
          {l.activity.at && ` · ${fmtDateTime(l.activity.at)}`}
        </div>
      )}
      {worth.length > 0 && <div className={SUB}>{worth.join(' · ')}</div>}
      {l.manual && (
        <div className={SUB}>stage set by hand{l.manual.by ? ` by ${l.manual.by.name}` : ''}</div>
      )}
      {l.comment && (
        <div className={cn(SUB, 'max-w-64 truncate')} title={l.comment.text}>
          🗨 “{l.comment.text}”{l.comment.by ? ` — ${l.comment.by}` : ''} ·{' '}
          {fmtDateTime(l.comment.at)}
        </div>
      )}
    </div>
  );
}
