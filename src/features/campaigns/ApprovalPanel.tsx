// File: ApprovalPanel.tsx
// Path: src/features/campaigns/ApprovalPanel.tsx
//
// A campaign's ✅ approval on its own page: "Submit for approval" (CASPA camp_approval&act=submit — its creator
// or an admin; e-mail only), or where it stands now, level by level, with a link to Campaign Approvals.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { campaignApprovalsApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';

const CHIP: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-700',
  skipped: 'bg-slate-100 text-slate-500',
};

export function ApprovalPanel({
  campaignId,
  channel,
  creatorId,
}: {
  campaignId: string;
  channel: string;
  creatorId: string;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { isSuperAdmin, can } = usePermissions();
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['campaign-approvals', 'of', campaignId],
    queryFn: () => campaignApprovalsApi.ofCampaign(campaignId),
    enabled: channel === 'EMAIL',
  });
  if (channel !== 'EMAIL' || q.isLoading) return null;
  const a = q.data;
  const mayStart = user?.id === creatorId || isSuperAdmin || can('outreach.manage');

  if (!a)
    return mayStart ? (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs">
        <span className="text-muted-foreground">
          Not under approval — sent as it is. Submit it and only the SPOCs every level approves are
          handed to the sender.
        </span>
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await campaignApprovalsApi.submit(campaignId);
              toast.success('Submitted for approval');
              void qc.invalidateQueries({ queryKey: ['campaign-approvals'] });
            } catch (e) {
              toast.error(e instanceof Error ? e.message : 'Submit failed');
            } finally {
              setBusy(false);
            }
          }}
        >
          ✅ Submit for approval
        </Button>
      </div>
    ) : null;

  const levels = [
    { n: 1, who: a.l1, st: a.l1Status },
    { n: 2, who: a.l2, st: a.l2Status },
    { n: 3, who: a.l3, st: a.l3Status },
    { n: 4, who: a.l4, st: a.l4Status },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs">
      <b>Approval:</b>
      <span
        className={cn('rounded-full px-2 py-0.5 font-semibold', CHIP[a.status] ?? CHIP.pending)}
      >
        {a.status === 'pending' ? `pending · level ${a.stage}` : a.status}
      </span>
      {levels.map(l => (
        <span key={l.n} className="text-muted-foreground">
          L{l.n} {l.who ?? 'none'}{' '}
          <span className={cn('rounded px-1', CHIP[l.st] ?? 'bg-slate-50 text-slate-400')}>
            {l.st || '—'}
          </span>
        </span>
      ))}
      {a.imported && <span className="text-muted-foreground">(decided in CASPA)</span>}
      <Link
        href="/campaign-approvals?view=all&status=any"
        className="ml-auto text-primary hover:underline"
      >
        Open Campaign Approvals →
      </Link>
    </div>
  );
}
