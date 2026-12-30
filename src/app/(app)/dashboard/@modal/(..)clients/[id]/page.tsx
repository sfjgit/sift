// /clients/[id] opened from the Dashboard: the same page, in a full-screen pop-up over it.
'use client';

import ClientPage from '@/app/(app)/clients/[id]/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Client">
      <ClientPage />
    </RouteModal>
  );
}
