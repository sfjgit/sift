// File: page.tsx
// Path: src/app/(app)/category-report/page.tsx
//
// CASPA 📈 Category Report. The screen itself is CategoryReportBoard: this page and the dashboard's
// full-screen pop-up (dashboard/@modal/(..)category-report) both render it.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { CategoryReportBoard } from '@/features/reports/CategoryReportBoard';

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <CategoryReportBoard />
    </RequirePermission>
  );
}
