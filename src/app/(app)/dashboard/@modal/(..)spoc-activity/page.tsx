// /spoc-activity opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA SPOC Activity overlay).
'use client';

import SpocActivityPage from '@/app/(app)/spoc-activity/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="SPOC activity">
      <SpocActivityPage />
    </RouteModal>
  );
}
