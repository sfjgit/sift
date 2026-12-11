// File: page.tsx
// Path: src/app/(app)/campaigns/[id]/page.tsx
//
// One campaign and its results. The per-status numbers come from the provider's webhooks
// (delivered / opened / replied …) — n8n never sees them, so this is the only place the truth
// of a send lives.

'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState, Spinner } from '@/components/common/states';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { useCampaign } from '@/features/campaigns/queries';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import type { CampaignStatus, RecipientStatus } from '@/types/campaigns';

const STATUS: Record<CampaignStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  RUNNING: { label: 'Running', tone: 'primary' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  DONE: { label: 'Done', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

// the funnel, in order, as the provider's events move recipients through it
const FUNNEL: { key: RecipientStatus; label: string; accent?: 'success' | 'warning' | 'danger' }[] =
  [
    { key: 'SENT', label: 'Sent' },
    { key: 'DELIVERED', label: 'Delivered' },
    { key: 'OPENED', label: 'Opened' },
    { key: 'CLICKED', label: 'Clicked' },
    { key: 'REPLIED', label: 'Replied', accent: 'success' },
    { key: 'BOUNCED', label: 'Bounced', accent: 'danger' },
  ];

function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const q = useCampaign(id);

  if (q.isLoading)
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Spinner /> Loading…
      </div>
    );
  if (q.error || !q.data)
    return (
      <ErrorState
        error={(q.error ?? new Error('Not found')) as Error}
        onRetry={() => void q.refetch()}
      />
    );

  const c = q.data;
  const r = c.recipients;
  const total = Object.values(r).reduce((n, v) => n + (v ?? 0), 0);

  return (
    <div className="space-y-4">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Campaigns
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <PageTitle>{c.name}</PageTitle>
        <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>
        <Pill tone={c.channel === 'WHATSAPP' ? 'success' : 'info'}>
          {c.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
        </Pill>
        <Pill tone="neutral">{c.stage === 'FRESH' ? 'Fresh' : c.stage}</Pill>
      </div>
      <p className="text-xs text-muted-foreground">
        By {fullName(c.createdBy)}
        {c.scheduledAt ? ` · scheduled ${fmtDateTime(c.scheduledAt)}` : ''}
        {c.dispatchedAt ? ` · sent ${fmtDateTime(c.dispatchedAt)}` : ''}
      </p>

      {/* the results — every number from the provider's webhooks */}
      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard compact label="Recipients" value={total} />
        {FUNNEL.map(f => (
          <StatCard key={f.key} compact label={f.label} value={r[f.key] ?? 0} accent={f.accent} />
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="crm-box p-4">
          <h3 className="mb-2 text-[13px] font-semibold">Message</h3>
          {c.subject && (
            <p className="mb-1 text-[13px]">
              <span className="text-muted-foreground">Subject: </span>
              {c.subject}
            </p>
          )}
          <p className="whitespace-pre-wrap text-[13.5px] text-muted-foreground">{c.body}</p>
        </div>
        <div className="crm-box p-4">
          <h3 className="mb-2 text-[13px] font-semibold">Audience</h3>
          <p className="text-[13px] text-muted-foreground">
            {total
              ? `${fmtNumber(total)} SPOCs were pulled when it ran.`
              : 'Resolved from a saved filter when n8n pulls it — approved, contactable SPOCs only.'}
          </p>
          <pre className="mt-2 overflow-x-auto rounded bg-surface p-2 text-[12px] text-muted-foreground">
            {JSON.stringify(c.audience, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="outreach.read">
      <CampaignDetailPage />
    </RequirePermission>
  );
}
