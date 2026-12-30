// File: page.tsx
// Path: src/app/(app)/leads/page.tsx
//
// 🎯 Leads (CASPA Pre MQL / MQL / SQL). The board itself is features/leads/LeadsBoard — the dashboard's pop-up
// (dashboard/@modal/(..)leads) renders this same page.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { LeadsBoard } from '@/features/leads/LeadsBoard';

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <LeadsBoard />
    </RequirePermission>
  );
}
