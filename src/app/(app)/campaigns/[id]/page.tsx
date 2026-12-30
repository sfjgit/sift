// File: page.tsx
// Path: src/app/(app)/campaigns/[id]/page.tsx
//
// One campaign and its results. The per-status numbers come from the provider's webhooks
// (delivered / opened / replied …) — n8n never sees them, so this is the only place the truth
// of a send lives.

'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Paperclip } from 'lucide-react';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState, Spinner } from '@/components/common/states';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { ApprovalPanel } from '@/features/campaigns/ApprovalPanel';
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

/**
 * The saved filter an n8n run resolves, read as words instead of JSON. A salesperson opening a
 * campaign should see "Maharashtra · has email · CIO" — not a developer's object literal. Keys
 * are de-camel-cased; ids we cannot name are shown as a count rather than a raw uuid.
 */
function AudienceSummary({ audience }: { audience: Record<string, unknown> }) {
  const entries = Object.entries(audience).filter(
    ([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
  );
  if (!entries.length)
    return <p className="mt-2 text-[13px] text-muted-foreground">Everyone in scope.</p>;

  const label = (k: string) =>
    k
      .replace(/Id(s)?$/, '')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, s => s.toUpperCase())
      .trim();
  const value = (v: unknown): string => {
    if (Array.isArray(v)) {
      const looksLikeId = v.every(x => typeof x === 'string' && /^[0-9a-f-]{20,}$/i.test(x));
      return looksLikeId ? `${v.length} selected` : v.join(', ');
    }
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    return String(v);
  };

  return (
    <dl className="mt-2 flex flex-wrap gap-1.5">
      {entries.map(([k, v]) => (
        <span
          key={k}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs"
        >
          <dt className="text-muted-foreground">{label(k)}:</dt>
          <dd className="font-medium">{value(v)}</dd>
        </span>
      ))}
    </dl>
  );
}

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
  const r = c.recipients.total;
  const total = Object.values(r).reduce<number>((n, v) => n + (v ?? 0), 0);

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
        <Pill tone="neutral">
          {c.messages.length} stage{c.messages.length === 1 ? '' : 's'}
        </Pill>
        {c.campaignNo && <Pill tone="neutral">{c.campaignNo}</Pill>}
        {/* CSR coverage track (CASPA outreach_track) */}
        {c.outreachTrack && (
          <Pill tone="info">{c.outreachTrack === 'SKILLING' ? 'Skilling' : 'Placement'}</Pill>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        By {fullName(c.createdBy)}
        {c.scheduledAt ? ` · scheduled ${fmtDateTime(c.scheduledAt)}` : ''}
        {c.dispatchedAt ? ` · sent ${fmtDateTime(c.dispatchedAt)}` : ''}
      </p>
      {/* the brochure / deck sent with the mail (CASPA attachment_path); the file lives in S3 / n8n */}
      {c.attachmentPath && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Paperclip className="size-3.5 shrink-0" />
          <span>Attachment:</span>
          {/^https?:\/\//i.test(c.attachmentPath) ? (
            <a
              href={c.attachmentPath}
              target="_blank"
              rel="noreferrer"
              className="truncate font-medium text-primary hover:underline"
            >
              {c.attachmentPath}
            </a>
          ) : (
            <span className="truncate font-medium text-foreground">{c.attachmentPath}</span>
          )}
        </p>
      )}
      <ApprovalPanel campaignId={c.id} channel={c.channel} creatorId={c.createdBy.id} />

      {/* the results — every number from the provider's webhooks */}
      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard compact label="Recipients" value={total} />
        {FUNNEL.map(f => (
          <StatCard key={f.key} compact label={f.label} value={r[f.key] ?? 0} accent={f.accent} />
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="crm-box p-4">
          <h3 className="mb-2 text-[13px] font-semibold">
            The sequence
            {c.template && (
              <span className="ml-1 font-normal text-muted-foreground">
                · from “{c.template.name}”
              </span>
            )}
          </h3>
          <ul className="space-y-3">
            {c.messages.map(m => {
              const sent = c.recipients.byStage[m.stage] ?? {};
              const n = Object.values(sent).reduce<number>((a, v) => a + (v ?? 0), 0);
              return (
                <li key={m.stage} className="border-b border-dotted pb-2 last:border-0">
                  <div className="flex items-center gap-2">
                    <Pill tone={m.stage === 'FRESH' ? 'primary' : 'neutral'}>
                      {m.stage === 'FRESH' ? 'Fresh' : m.stage}
                    </Pill>
                    <span className="text-xs text-muted-foreground">
                      {n ? `${fmtNumber(n)} sent` : 'not sent yet'}
                    </span>
                  </div>
                  {m.subject && <p className="mt-1 text-[13px] font-medium">{m.subject}</p>}
                  <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[13px] text-muted-foreground">
                    {m.body}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="crm-box p-4">
          <h3 className="mb-2 text-[13px] font-semibold">Audience</h3>
          <p className="text-[13px] text-muted-foreground">
            {total
              ? `${fmtNumber(total)} SPOCs were pulled when it ran.`
              : 'Resolved from a saved filter when n8n pulls it — approved, contactable SPOCs only.'}
          </p>
          <AudienceSummary audience={c.audience} />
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
