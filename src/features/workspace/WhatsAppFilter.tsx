// File: WhatsAppFilter.tsx
// Path: src/features/workspace/WhatsAppFilter.tsx
//
// CASPA's WhatsApp filter row and the summary bar above the table (view_spoc_csr_dashboard.php
// L16090 and waBarSync L30205). Both read only:
//
//   Status    Not sent yet / Sent / Delivered / Read / Replied / Not delivered
//             (delivered includes read and replied; "not sent" + a message = never got that one)
//   Message   what went out to the SPOCs you can see, newest first (/spocs/wa-messages)
//   Sent      a from–to range of India days, or Today / Yesterday / Last 7 / Last 30 days
//
// The bar counts every WhatsApp sent to the SPOCs the list shows (/spocs/wa-summary); a chip sets
// the Status filter to that result.

'use client';

import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface WaFilterValue {
  waSt: string;
  waM: string;
  waDf: string;
  waDt: string;
}

export const waFilterOn = (v: WaFilterValue) => !!(v.waSt || v.waM || v.waDf || v.waDt);

const STATUSES = [
  { value: '', label: 'Everyone' },
  { value: 'notsent', label: 'Not sent yet' },
  { value: 'sent', label: 'Sent' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'read', label: 'Read' },
  { value: 'replied', label: 'Replied' },
  { value: 'failed', label: 'Not delivered' },
];

interface WaMessage {
  key: string;
  name: string;
  sent: number;
  last: string | null;
}
interface WaSummary {
  totals: {
    messages: number;
    contacts: number;
    delivered: number;
    read: number;
    replied: number;
    failed: number;
    pending: number;
  };
  by: 'all' | 'mine';
}

/** an India calendar day, n days ago */
const istDay = (n = 0) =>
  new Date(Date.now() + 5.5 * 3_600_000 - n * 86_400_000).toISOString().slice(0, 10);

const selectCls =
  'h-8 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

export function WhatsAppFilterRow({
  value,
  onChange,
}: {
  value: WaFilterValue;
  onChange: (patch: Partial<WaFilterValue>) => void;
}) {
  const msgs = useQuery({
    queryKey: ['spocs', 'wa-messages'],
    queryFn: () => api.get<WaMessage[]>('/spocs/wa-messages'),
    staleTime: 5 * 60 * 1000,
  });
  const quick: [string, number, number][] = [
    ['Today', 0, 0],
    ['Yesterday', 1, 1],
    ['Last 7 days', 6, 0],
    ['Last 30 days', 29, 0],
  ];
  const picked = msgs.data?.find(m => m.key === value.waM);

  return (
    <div
      className="flex flex-wrap items-end gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2"
      role="group"
      aria-label="WhatsApp filter"
    >
      <span className="self-center text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        💬 WhatsApp
      </span>
      <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
        Status
        <select
          className={selectCls}
          value={value.waSt}
          onChange={e => onChange({ waSt: e.target.value })}
        >
          {STATUSES.map(s => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-48 flex-col gap-0.5 text-[11px] text-muted-foreground">
        Message
        <select
          className={cn(selectCls, 'max-w-72')}
          value={value.waM}
          onChange={e => onChange({ waM: e.target.value })}
        >
          <option value="">{msgs.isLoading ? 'Loading…' : 'Any message'}</option>
          {value.waM && !picked && <option value={value.waM}>(this message)</option>}
          {(msgs.data ?? []).map(m => (
            <option key={m.key} value={m.key}>
              {m.name} · {fmtNumber(m.sent)} sent
              {m.last
                ? ` · ${new Date(m.last).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
                : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
        Sent from
        <Input
          type="date"
          className="h-8 w-36"
          value={value.waDf}
          onChange={e => onChange({ waDf: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
        to
        <Input
          type="date"
          className="h-8 w-36"
          value={value.waDt}
          onChange={e => onChange({ waDt: e.target.value })}
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {quick.map(([label, from, to]) => {
          const df = istDay(from);
          const dt = istDay(to);
          return (
            <Button
              key={label}
              type="button"
              size="xs"
              variant={value.waDf === df && value.waDt === dt ? 'default' : 'outline'}
              onClick={() => onChange({ waDf: df, waDt: dt })}
            >
              {label}
            </Button>
          );
        })}
      </div>
      {waFilterOn(value) && (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={() => onChange({ waSt: '', waM: '', waDf: '', waDt: '' })}
        >
          <X /> Clear
        </Button>
      )}
      {waFilterOn(value) && (
        <span className="basis-full text-[11px] text-muted-foreground">
          {describe(value, picked?.name)}
        </span>
      )}
    </div>
  );
}

/** CASPA's waFiltSay: the filter in one sentence */
function describe(v: WaFilterValue, msg?: string) {
  const st = STATUSES.find(s => s.value === v.waSt)?.label.toLowerCase();
  const what = msg ? `“${msg}”` : 'a WhatsApp message';
  const when =
    v.waDf && v.waDt
      ? v.waDf === v.waDt
        ? ` on ${v.waDf}`
        : ` between ${v.waDf} and ${v.waDt}`
      : v.waDf
        ? ` since ${v.waDf}`
        : v.waDt
          ? ` up to ${v.waDt}`
          : '';
  if (v.waSt === 'notsent') return `SPOCs never sent ${what}${when}.`;
  if (!v.waSt || v.waSt === 'sent') return `SPOCs sent ${what}${when}.`;
  return `SPOCs with ${what} ${st}${when}.`;
}

export function WhatsAppBar({
  params,
  onPick,
  onReport,
  active,
}: {
  params: object;
  onPick: (status: string) => void;
  /** CASPA's 📊 Full report: Campaigns → WhatsApp → WhatsApp Report */
  onReport: () => void;
  active: string;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'wa-summary', params],
    queryFn: () => api.get<WaSummary>('/spocs/wa-summary', params),
    staleTime: 60_000,
  });
  const t = q.data?.totals;
  const pct = (a = 0, b = 0) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const chips: { label: string; n?: number; sub?: string; st: string; red?: boolean }[] = [
    { label: 'Sent', n: t?.messages, sub: `${fmtNumber(t?.contacts ?? 0)} contacts`, st: 'sent' },
    { label: 'Delivered', n: t?.delivered, sub: pct(t?.delivered, t?.messages), st: 'delivered' },
    { label: 'Read', n: t?.read, sub: pct(t?.read, t?.delivered), st: 'read' },
    { label: 'Replied', n: t?.replied, sub: pct(t?.replied, t?.delivered), st: 'replied' },
    {
      label: 'Not delivered',
      n: t?.failed,
      sub: pct(t?.failed, t?.messages),
      st: 'failed',
      red: true,
    },
    { label: 'Waiting', n: t?.pending, sub: 'no delivery report yet', st: 'sent' },
  ];
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="WhatsApp summary"
      title={`${q.data?.by === 'mine' ? 'Your messages' : 'All messages'} to the SPOCs in this view, all dates`}
    >
      <span className="text-xs font-medium text-muted-foreground">💬 WhatsApp</span>
      {q.isError && <span className="text-xs text-destructive">Summary could not load</span>}
      {chips.map(c => (
        <button
          key={c.label}
          type="button"
          onClick={() => onPick(c.st)}
          data-active={active === c.st && c.label !== 'Waiting'}
          title={`Show the SPOCs: ${c.label.toLowerCase()}`}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium hover:bg-muted/60',
            'data-[active=true]:border-primary data-[active=true]:bg-primary/10',
            c.red && 'text-destructive'
          )}
        >
          {c.label}
          <span className="tabular">{q.isLoading ? '…' : fmtNumber(c.n ?? 0)}</span>
          {c.sub && !q.isLoading && (
            <span className="text-[10px] font-normal text-muted-foreground">{c.sub}</span>
          )}
        </button>
      ))}
      <Button type="button" size="xs" variant="ghost" onClick={onReport}>
        📊 Full report
      </Button>
    </div>
  );
}
