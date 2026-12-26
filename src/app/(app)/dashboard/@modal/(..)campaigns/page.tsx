// /campaigns opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA campaign list).
'use client';

import CampaignsPage from '@/app/(app)/campaigns/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Campaigns">
      <CampaignsPage />
    </RouteModal>
  );
}
