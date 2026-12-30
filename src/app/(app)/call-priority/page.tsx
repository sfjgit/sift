// File: page.tsx
// Path: src/app/(app)/call-priority/page.tsx
//
// 📞 Call Priority. The list itself is features/calls/CallPriorityBoard — the dashboard's pop-up
// (dashboard/@modal/(..)call-priority) renders this same page.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { CallPriorityBoard } from '@/features/calls/CallPriorityBoard';

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <CallPriorityBoard />
    </RequirePermission>
  );
}
