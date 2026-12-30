// /assigned-report opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA Assigned Report).
'use client';

import AssignedReportPage from '@/app/(app)/assigned-report/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Assigned report">
      <AssignedReportPage />
    </RouteModal>
  );
}
