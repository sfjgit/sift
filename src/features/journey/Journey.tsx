'use client';
// CASPA "🧭 Client & SPOC history" (cjOverlay) and the lead journey (sqlJourney), as sections
// for the client / SPOC pages and as pop-ups for the roster and the Leads page.

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Pill } from '@/components/common/badges';
import { Spinner } from '@/components/common/states';
import { Combobox } from '@/components/pickers/Combobox';
import { journeyApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SpocJourney as Journey } from '@/types/journey';
import { Timeline } from './Timeline';

const STAGE: Record<Journey['stage'], string> = {
  NONE: 'Not a lead yet',
  PRE_MQL: 'Pre MQL',
  MQL: 'MQL',
  SQL: 'SQL',
};

/** every SPOC of the client, one timeline; pick a SPOC to narrow */
export function ClientHistory({ clientId, maxHeight }: { clientId: string; maxHeight?: string }) {
  const [spocId, setSpocId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['journey', 'client', clientId, spocId],
    queryFn: () => journeyApi.client(clientId, spocId),
  });
  const d = q.data;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Combobox
          value={spocId}
          onChange={setSpocId}
          options={(d?.spocs ?? [])
            .slice()
            .sort((a, b) => b.events - a.events)
            .map(s => ({
              value: s.id,
              label: `${s.name}${s.designation ? ` · ${s.designation}` : ''} (${s.events})`,
            }))}
          placeholder={`All SPOCs (${fmtNumber(d?.spocs.length ?? 0)})`}
          clearable
          className="w-80"
          size="sm"
        />
        {d && (
          <span>
            {fmtNumber(d.items.length)} events ·{' '}
            {fmtNumber(d.spocs.filter(s => s.events > 0).length)} SPOCs with history
          </span>
        )}
        {spocId && (
          <Link href={`/spocs/${spocId}#journey`} className="ml-auto text-primary hover:underline">
            Open this SPOC’s journey →
          </Link>
        )}
      </div>
      {q.isLoading || !d ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Spinner /> Building the history…
        </p>
      ) : (
        <Timeline
          items={d.items}
          totals={d.totals}
          showSpoc={!spocId}
          {...(maxHeight && { maxHeight })}
        />
      )}
    </div>
  );
}

/** reply → meeting → held → proposal → deal, each with its date */
function Milestones({ j }: { j: Journey }) {
  const m = j.milestones;
  const steps: { label: string; at: string | null }[] = [
    {
      label: 'First contact',
      at: [m.firstMail, m.firstWhatsapp, m.firstCall].filter(Boolean).sort()[0] ?? null,
    },
    { label: 'Replied (Pre MQL)', at: m.firstReply },
    {
      label: 'MQL / meeting',
      at: [m.firstMql, m.firstMeeting].filter(Boolean).sort()[0] ?? null,
    },
    { label: 'Meeting held', at: m.firstHeldMeeting },
    { label: 'Proposal', at: m.firstProposal },
    { label: 'Deal (SQL)', at: m.firstDeal },
  ];
  return (
    <div className="flex flex-wrap items-stretch gap-1">
      {steps.map((s, i) => (
        <div key={s.label} className="flex items-center gap-1">
          <div
            className={cn(
              'rounded-md border px-2.5 py-1.5 text-xs',
              s.at
                ? 'border-success/40 bg-success/10'
                : 'border-dashed border-border text-muted-foreground'
            )}
          >
            <div className="font-medium">{s.label}</div>
            <div className="tabular">{s.at ? fmtDateTime(s.at) : 'not yet'}</div>
          </div>
          {i < steps.length - 1 && <ArrowRight className="size-3.5 text-muted-foreground" />}
        </div>
      ))}
    </div>
  );
}

/** one SPOC: the lead journey header + its timeline */
export function SpocJourneyView({
  spocId,
  maxHeight,
  header = false,
}: {
  spocId: string;
  maxHeight?: string;
  header?: boolean;
}) {
  const q = useQuery({
    queryKey: ['journey', 'spoc', spocId],
    queryFn: () => journeyApi.spoc(spocId),
  });
  const j = q.data;
  if (q.isLoading || !j)
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Spinner /> Building the journey…
      </p>
    );
  return (
    <div className="flex flex-col gap-3">
      {header && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href={`/spocs/${j.spoc.id}`} className="font-semibold hover:text-primary">
            {j.spoc.name}
          </Link>
          {j.spoc.designation && (
            <span className="text-muted-foreground">{j.spoc.designation}</span>
          )}
          <Link href={`/clients/${j.spoc.client.id}`} className="hover:text-primary">
            {j.spoc.client.name}
          </Link>
          {j.spoc.owner && <span className="text-muted-foreground">SPOC by {j.spoc.owner}</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Pill
          tone={
            j.stage === 'SQL'
              ? 'success'
              : j.stage === 'MQL'
                ? 'violet'
                : j.stage === 'PRE_MQL'
                  ? 'info'
                  : 'neutral'
          }
        >
          {STAGE[j.stage]}
        </Pill>
        {j.manualStage && (
          <span className="text-xs text-muted-foreground">
            marked {STAGE[j.manualStage.stage as Journey['stage']] ?? j.manualStage.stage}
            {j.manualStage.at ? ` on ${fmtDateTime(j.manualStage.at)}` : ''}
          </span>
        )}
      </div>
      <Milestones j={j} />
      <Timeline
        items={j.items}
        totals={j.totals}
        showSpoc={false}
        {...(maxHeight && { maxHeight })}
      />
    </div>
  );
}

export function SpocJourneyDialog({
  spocId,
  name,
  onClose,
}: {
  spocId: string;
  name: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Lead journey · {name}</DialogTitle>
          <DialogDescription>
            Reply → meeting → proposal → deal, and everything around it.
          </DialogDescription>
        </DialogHeader>
        <SpocJourneyView spocId={spocId} header maxHeight="max-h-[55vh]" />
      </DialogContent>
    </Dialog>
  );
}

export function ClientHistoryDialog({
  clientId,
  name,
  onClose,
}: {
  clientId: string;
  name: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Client &amp; SPOC history · {name}</DialogTitle>
          <DialogDescription>
            Every SPOC of this client: mails, replies, WhatsApp, calls, meetings, proposals, deals.
          </DialogDescription>
        </DialogHeader>
        <ClientHistory clientId={clientId} maxHeight="max-h-[58vh]" />
      </DialogContent>
    </Dialog>
  );
}
