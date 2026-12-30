// File: page.tsx
// Path: src/app/(app)/campaigns/page.tsx
//
// The real Campaigns page (full chrome + sidebar). It renders CampaignHubContent — the SAME
// component the dashboard opens as a dialog — so the page and the dialog hold identical
// functionality and never drift. It reads the dashboard filters from the URL (carried over when
// you arrive here) via the shared params builder, so the page shows the same slice.

'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUrlState } from '@/lib/nav/url-state';
import { WS_DEFAULTS, spocParamsFromState } from '@/features/workspace/params';
import { CampaignHubContent, type Tab } from '@/features/campaigns/CampaignHubContent';
import type { CreatePreset } from '@/features/campaigns/CreateAssign';

/** ?tab=create, with ?clientId= or ?sel=id,id — where the old /campaigns/new links land */
function openOn(sp: URLSearchParams): { tab?: Tab; preset?: CreatePreset } {
  if (sp.get('tab') !== 'create') return {};
  const clientId = sp.get('clientId');
  const spocIds = (sp.get('sel') ?? '').split(',').filter(Boolean);
  if (clientId) return { tab: 'create', preset: { clientId } };
  if (spocIds.length) return { tab: 'create', preset: { spocIds, category: 'CSR', ticked: true } };
  return { tab: 'create' };
}

export default function CampaignsPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const { state: u } = useUrlState(WS_DEFAULTS);
  const params = useMemo(() => spocParamsFromState(u, { owner: u.owner || undefined }), [u]);

  const start = openOn(new URLSearchParams(sp.toString()));

  return (
    <div className="flex h-[calc(100svh-5.5rem)] min-h-0 flex-col">
      <CampaignHubContent
        params={params}
        mailStage={u.mailStage || undefined}
        initialTab={start.tab}
        initialPreset={start.preset}
        // No dashboard behind the page, so "Filters" takes you to the dashboard carrying this slice.
        onEditFilters={() => router.push(`/dashboard?${sp.toString()}`)}
      />
    </div>
  );
}
