// File: WaCards.tsx
// Path: src/features/campaigns/WaCards.tsx
//
// CASPA's WhatsApp result cards (view_spoc_csr_dashboard.php waCardsHtml): Sent, Delivered, Read, Replied, Not
// delivered, Waiting — the number, a bar for its share, and what that share is of. Used by the WhatsApp Report
// (a card filters the list below) and the Email → WhatsApp Report.

import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export type WaCardKey = '' | 'delivered' | 'read' | 'replied' | 'failed' | 'sent';
export interface WaCardTotals {
  messages: number;
  contacts: number;
  delivered: number;
  read: number;
  replied: number;
  failed: number;
  pending: number;
}

const of = (v: number, base: number) => (base ? Math.min(100, Math.round((v * 100) / base)) : 0);
const pct = (v: number, base: number) => (base ? `${of(v, base)}%` : '-');

export function WaCards({
  t,
  on,
  onPick,
}: {
  /** undefined while loading */
  t?: WaCardTotals;
  /** the card whose result the list is filtered on */
  on?: WaCardKey;
  onPick?: (k: WaCardKey) => void;
}) {
  const z = t ?? {
    messages: 0,
    contacts: 0,
    delivered: 0,
    read: 0,
    replied: 0,
    failed: 0,
    pending: 0,
  };
  const cards: [WaCardKey, string, string, string, number, number, string][] = [
    [
      '',
      'Sent',
      '✓',
      'bg-slate-500',
      z.messages,
      z.messages ? 100 : 0,
      `to ${fmtNumber(z.contacts)} contact${z.contacts === 1 ? '' : 's'}`,
    ],
    [
      'delivered',
      'Delivered',
      '✓✓',
      'bg-emerald-500',
      z.delivered,
      of(z.delivered, z.messages),
      `${pct(z.delivered, z.messages)} of sent`,
    ],
    [
      'read',
      'Read',
      '✓✓',
      'bg-sky-500',
      z.read,
      of(z.read, z.delivered),
      `${pct(z.read, z.delivered)} of delivered`,
    ],
    [
      'replied',
      'Replied',
      '↩',
      'bg-violet-500',
      z.replied,
      of(z.replied, z.delivered),
      `${pct(z.replied, z.delivered)} of delivered`,
    ],
    [
      'failed',
      'Not delivered',
      '!',
      'bg-rose-500',
      z.failed,
      of(z.failed, z.messages),
      `${pct(z.failed, z.messages)} of sent`,
    ],
    [
      'sent',
      'Waiting',
      '🕓',
      'bg-amber-500',
      z.pending,
      of(z.pending, z.messages),
      'sent, no delivery report yet',
    ],
  ];
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
      {cards.map(([k, label, icon, color, n, share, sub]) => {
        const inner = (
          <>
            <span className={cn('absolute inset-y-0 left-0 w-1', color)} aria-hidden />
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <span className="text-muted-foreground" aria-hidden>
                {icon}
              </span>
              {label}
            </span>
            <b className="block text-xl leading-7 tabular">{t ? fmtNumber(n) : '…'}</b>
            <span className="my-1 block h-1 overflow-hidden rounded-full bg-muted">
              <span
                className={cn('block h-full rounded-full', color)}
                style={{ width: `${share}%` }}
              />
            </span>
            <span className="block text-[11px] text-muted-foreground">{sub}</span>
          </>
        );
        const cls = cn(
          'relative overflow-hidden rounded-lg border bg-card py-2 pr-3 pl-4 text-left',
          on === k && 'bg-muted ring-2 ring-ring'
        );
        return onPick ? (
          <button
            key={k}
            type="button"
            aria-pressed={on === k}
            title="Click to see them"
            className={cn(cls, 'hover:bg-muted')}
            onClick={() => onPick(k)}
          >
            {inner}
          </button>
        ) : (
          <div key={k} className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** a section title over a table, with what a click does */
export function WaListHead({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2 border-l-4 border-emerald-500 pl-2">
      <b className="text-sm">{title}</b>
      {hint && <span className="text-muted-foreground">{hint}</span>}
    </div>
  );
}
