// /clients opened from the Dashboard: the same page, in a full-screen pop-up over it.
'use client';

import ClientsPage from '@/app/(app)/clients/page';
import { RouteModal } from '@/components/common/RouteModal';

export default function Intercepted() {
  return (
    <RouteModal label="Clients">
      <ClientsPage />
    </RouteModal>
  );
}
