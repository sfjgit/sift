// /campaign-approvals opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA Approvals overlay).
'use client';

import ApprovalsPage from '@/app/(app)/campaign-approvals/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Campaign approvals">
      <ApprovalsPage />
    </RouteModal>
  );
}
