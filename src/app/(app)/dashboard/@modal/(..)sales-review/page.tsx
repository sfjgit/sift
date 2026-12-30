// /sales-review opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA sales status report).
'use client';

import SalesReviewPage from '@/app/(app)/sales-review/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Sales report">
      <SalesReviewPage />
    </RouteModal>
  );
}
