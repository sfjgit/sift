// /leads opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA Pre MQL / MQL / SQL overlay).
'use client';

import LeadsPage from '@/app/(app)/leads/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Leads">
      <LeadsPage />
    </RouteModal>
  );
}
