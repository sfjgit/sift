// File: LeadMark.tsx
// Path: src/features/spocs/LeadMark.tsx
//
// CASPA's MQL / SQL / Call-Priority marking, as proper controls.
//   • LeadBadge        — shows a SPOC's stage, where it is read (list column, SPOC page)
//   • LeadMarkMenu     — the per-SPOC "set stage / call today" menu
//   • LeadBulkButtons  — mark many at once (the bulk bar on the SPOC list)
//
// A SPOC moves NONE → MQL (marketing qualified) → SQL (sales qualified). Call Priority is a
// separate "ring them today" flag (a reply on a campaign also sets it, from the webhook).

'use client';

import { Phone, Target, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { Pill, type Tone } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAction } from '@/hooks/useResource';
import { spocHooks } from '@/hooks/queries';
import { spocsApi } from '@/lib/api/endpoints';
import type { LeadStage } from '@/types/crm';

export const LEAD: Record<
  Exclude<LeadStage, 'NONE'>,
  { label: string; tone: Tone; full: string }
> = {
  PRE_MQL: { label: 'Pre-MQL', tone: 'neutral', full: 'Replied — not yet met' },
  MQL: { label: 'MQL', tone: 'info', full: 'Marketing qualified — a meeting is booked' },
  SQL: { label: 'SQL', tone: 'success', full: 'Sales qualified — a deal closed' },
};

/** the stage as a badge — nothing for NONE */
export function LeadBadge({ stage, callPriority }: { stage: LeadStage; callPriority?: boolean }) {
  if (stage === 'NONE' && !callPriority) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {stage !== 'NONE' && (
        <span title={LEAD[stage].full}>
          <Pill tone={LEAD[stage].tone}>{LEAD[stage].label}</Pill>
        </span>
      )}
      {callPriority && (
        <span title="Flagged to call today">
          <Pill tone="warning">
            <Phone className="size-3" /> Call
          </Pill>
        </span>
      )}
    </span>
  );
}

/** the per-SPOC menu: set stage, toggle call-today */
export function LeadMarkMenu({
  spocId,
  stage,
  callPriority,
  children,
}: {
  spocId: string;
  stage: LeadStage;
  callPriority: boolean;
  children: React.ReactNode;
}) {
  const set = useAction(
    (body: { stage?: LeadStage; callPriority?: boolean }) => spocsApi.setLead(spocId, body),
    { invalidate: [spocHooks.keys.all], success: 'Lead updated' }
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Lead stage</DropdownMenuLabel>
        {(['PRE_MQL', 'MQL', 'SQL', 'NONE'] as LeadStage[]).map(v => (
          <DropdownMenuItem key={v} onSelect={() => set.mutate({ stage: v })}>
            <span className="w-14 font-semibold">{v === 'NONE' ? '—' : LEAD[v as 'MQL'].label}</span>
            {v === 'NONE' ? 'Clear' : LEAD[v as 'MQL'].full}
            {stage === v && <span className="ml-auto text-primary">●</span>}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={callPriority}
          onCheckedChange={v => set.mutate({ callPriority: v })}
        >
          <Phone className="size-3.5" /> Call today
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** the bulk bar buttons — mark many ticked SPOCs at once */
export function LeadBulkButtons({ spocIds, onDone }: { spocIds: string[]; onDone?: () => void }) {
  const bulk = useAction(
    (body: { stage?: LeadStage; callPriority?: boolean }) => spocsApi.setLeadBulk(spocIds, body),
    {
      invalidate: [spocHooks.keys.all],
      success: r => `${r.changed} updated`,
      onSuccess: () => onDone?.(),
    }
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline">
          <Target /> Mark lead
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuItem onSelect={() => bulk.mutate({ stage: 'PRE_MQL' })}>
          <Target /> Mark Pre-MQL
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => bulk.mutate({ stage: 'MQL' })}>
          <TrendingUp /> Mark MQL
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => bulk.mutate({ stage: 'SQL' })}>
          <TrendingUp /> Mark SQL
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => bulk.mutate({ stage: 'NONE' })}>
          <span className="w-4" /> Clear stage
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => bulk.mutate({ callPriority: true })}>
          <Phone /> Flag to call today
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => bulk.mutate({ callPriority: false })}>
          <Phone /> Clear call flag
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** a quick inline "+MQL" button like CASPA's, for a row that has no stage yet */
export function QuickMql({ spocId, stage }: { spocId: string; stage: LeadStage }) {
  const set = useAction((v: LeadStage) => spocsApi.setLead(spocId, { stage: v }), {
    invalidate: [spocHooks.keys.all],
  });
  if (stage !== 'NONE') return <LeadBadge stage={stage} />;
  return (
    <button
      type="button"
      onClick={() => {
        set.mutate('MQL');
        toast.success('Marked MQL');
      }}
      className="rounded-full border border-dashed border-info/50 px-2 py-0.5 text-[11px] font-medium text-info hover:bg-info/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      + MQL
    </button>
  );
}
