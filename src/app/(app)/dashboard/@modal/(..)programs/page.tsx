// /programs opened from the Dashboard: the same page, in a full-screen pop-up over it (CASPA 🎯 Programs).
'use client';

import ProgramsPage from '@/app/(app)/programs/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Programs">
      <ProgramsPage />
    </RouteModal>
  );
}
