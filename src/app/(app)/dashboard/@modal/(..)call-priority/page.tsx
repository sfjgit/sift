// /call-priority opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA Call Priority overlay).
'use client';

import CallPriorityPage from '@/app/(app)/call-priority/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Call priority">
      <CallPriorityPage />
    </RouteModal>
  );
}
