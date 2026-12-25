// /spocs opened from the Dashboard: the same page, in a full-screen pop-up over it.
'use client';

import SpocsPage from '@/app/(app)/spocs/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="SPOCs">
      <SpocsPage />
    </RouteModal>
  );
}
