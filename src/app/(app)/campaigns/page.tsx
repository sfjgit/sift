// File: page.tsx
// Path: src/app/(app)/campaigns/page.tsx
//
// Campaigns — CASPA's Fresh / FU1–5 email & WhatsApp sends, rebuilt. We own the campaign; n8n
// runs it; the provider reports delivery back by webhook. This page lists them and their
// headline result; "New campaign" builds one; a row opens its results.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Megaphone, Plus, Search } from 'lucide-react';
import { useDebounce } from 'use-debounce';
import { Button } from '@/components/ui/button';
import { tourTarget } from '@/features/tour/tour.constants';
import { Input } from '@/components/ui/input';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { UserAvatar } from '@/components/common/UserAvatar';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { useCampaigns } from '@/features/campaigns/queries';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import type { CampaignStatus } from '@/types/campaigns';

const STATUS: Record<CampaignStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  RUNNING: { label: 'Running', tone: 'primary' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  DONE: { label: 'Done', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

function CampaignsPage() {
  const { can } = usePermissions();
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 300);
  const params = useMemo(() => ({ search: search || undefined, limit: 50 }), [search]);
  const q = useCampaigns(params);
  const rows = q.data ?? [];
  const canManage = can('outreach.manage');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="Fresh and follow-up sends. We build them; n8n runs them; results come back from the provider.">
            Campaigns
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            n8n sends on the schedule; delivered / opened / replied are reported back here.
          </p>
        </div>
        {canManage && (
          <Button size="sm" asChild {...tourTarget('campaigns-new')}>
            <Link href="/campaigns/new">
              <Plus /> New campaign
            </Link>
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Search campaigns…"
          aria-label="Search campaigns"
          className="h-9 pl-8"
        />
      </div>

      {q.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : !rows.length ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="Build one and schedule it — n8n picks it up at its run time."
          action={
            canManage && (
              <Button size="sm" asChild>
                <Link href="/campaigns/new">
                  <Plus /> New campaign
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="crm-box overflow-x-auto">
          <table className="crm-sheet">
            <thead>
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Channel</th>
                <th scope="col">Sequence</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Recipients
                </th>
                <th scope="col">Scheduled</th>
                <th scope="col">By</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id}>
                  <td className="max-w-64">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {c.name}
                    </Link>
                    {c.campaignNo && (
                      <span className="block text-xs text-muted-foreground">{c.campaignNo}</span>
                    )}
                  </td>
                  <td>
                    <Pill tone={c.channel === 'WHATSAPP' ? 'success' : 'info'}>
                      {c.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
                    </Pill>
                  </td>
                  <td className="whitespace-nowrap">
                    {c._count.messages} stage{c._count.messages === 1 ? '' : 's'}
                  </td>
                  <td>
                    <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>
                  </td>
                  <td className="text-right tabular">{fmtNumber(c._count.recipients)}</td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {c.scheduledAt ? fmtDateTime(c.scheduledAt) : '—'}
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-[13px]">
                      <UserAvatar person={c.createdBy} size="xs" /> {fullName(c.createdBy)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="outreach.read">
      <CampaignsPage />
    </RequirePermission>
  );
}
