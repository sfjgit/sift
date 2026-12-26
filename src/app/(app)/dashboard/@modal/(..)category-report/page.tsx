// /category-report opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA Category Report).
'use client';

import CategoryReportPage from '@/app/(app)/category-report/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Category report">
      <CategoryReportPage />
    </RouteModal>
  );
}
