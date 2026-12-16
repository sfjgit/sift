// File: page.tsx
// Path: src/app/(app)/campaigns/new/page.tsx

'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { PageTitle } from '@/components/common/PageHeader';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { CampaignForm } from '@/features/campaigns/CampaignForm';
import { useCreateCampaign } from '@/features/campaigns/queries';

function NewCampaignPage() {
  const router = useRouter();
  const params = useSearchParams();
  const create = useCreateCampaign();
  return (
    <div className="space-y-3">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Campaigns
      </Link>
      <PageTitle hint="Build the send; n8n runs it at the scheduled time.">New campaign</PageTitle>
      <CampaignForm
        busy={create.isPending}
        initialBu={params.get('businessUnitId') ?? undefined}
        initialSl={params.get('serviceLineId') ?? undefined}
        // the rows ticked in the workspace, handed over through the URL
        initialSpocIds={params.get('sel')?.split(',').filter(Boolean) ?? undefined}
        onSubmit={body =>
          create.mutate(body, {
            onSuccess: r => router.push(`/campaigns/${r.id}`),
          })
        }
      />
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="outreach.manage">
      <NewCampaignPage />
    </RequirePermission>
  );
}
