// File: page.tsx
// Path: src/app/(app)/programs/page.tsx
//
// CASPA 🎯 Programs. The screen itself is ProgramsBoard: this page and the dashboard's
// full-screen pop-up (dashboard/@modal/(..)programs) both render it.

'use client';

import { RequirePermission } from '@/features/auth/RequirePermission';
import { ProgramsBoard } from '@/features/programmes/ProgramsBoard';

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <ProgramsBoard />
    </RequirePermission>
  );
}
