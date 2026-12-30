// File: page.tsx
// Path: src/app/(app)/assigned-report/page.tsx
//
// CASPA 🧭 Assigned Report. The screen itself is AssignedReportBoard: this page and the dashboard's
// full-screen pop-up (dashboard/@modal/(..)assigned-report) both render it.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { AssignedReportBoard } from '@/features/reports/AssignedReport';

export default function Page() {
  return (
    <RequirePermission perm="clients.assign">
      <AssignedReportBoard />
    </RequirePermission>
  );
}
