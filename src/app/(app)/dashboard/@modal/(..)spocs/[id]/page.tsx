// /spocs/[id] opened from the Dashboard: the same page, in a full-screen pop-up over it.
'use client';

import SpocPage from '@/app/(app)/spocs/[id]/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="SPOC">
      <SpocPage />
    </RouteModal>
  );
}
