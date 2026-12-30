// File: page.tsx
// Path: src/app/(app)/campaign-approvals/page.tsx
//
// ✅ Campaign Approvals. The board itself is features/campaigns/ApprovalsBoard — the dashboard's pop-up
// (dashboard/@modal/(..)campaign-approvals) renders this same page.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { ApprovalsBoard } from '@/features/campaigns/ApprovalsBoard';

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <ApprovalsBoard />
    </RequirePermission>
  );
}
