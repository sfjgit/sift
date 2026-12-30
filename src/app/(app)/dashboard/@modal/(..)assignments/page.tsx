// /assignments opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA client assignments).
'use client';

import AssignmentsPage from '@/app/(app)/assignments/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Assignments">
      <AssignmentsPage />
    </RouteModal>
  );
}
