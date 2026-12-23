// File: page.tsx
// Path: src/app/(app)/dashboard/page.tsx
//
// THE DASHBOARD — the one operating screen (15 Dec 2026; moved here from /workspace on 23 Dec,
// when it replaced the old SPOC Dashboard page — that page's Category Report is /category-report).
//
// On the CEO's instruction (14 Dec review) this page is now a single view: CASPA's combined SPOC
// dashboard as a place to WORK, not a set of tabs. Everything is handy here — the funnel counts,
// the records (SPOCs or Clients, one toggle), and every row action on a right-click. The old tabs
// (boards, Today, Overview, Pipeline, Activity) were removed to make this the flow; the analytics
// they held live on /dashboard, and personal boards can come back as a view inside this screen if
// they're asked for again. /workspace forwards here with its query, so old links keep working.

'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Building2, Sparkles, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HelpButton } from '@/features/help/HelpSheet';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { useUi } from '@/stores/ui';
import { CommandView } from '@/features/workspace/CommandView';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const { openClientDialog, openSpocDialog } = useUi();
  const canWork = can('clients.read') || can('spocs.read');

  return (
    <div className="flex flex-col gap-3 md:h-[calc(100svh-var(--topbar-h,3.5rem)-1.5rem)]">
      <PageHeader
        title={
          <>
            {greeting()}, {user?.firstName}{' '}
            <span className="inline-block origin-bottom-right animate-[wave_1.6s_ease-in-out_1]">
              👋
            </span>
          </>
        }
        description={format(new Date(), 'EEEE, d MMMM')}
        actions={
          <>
            <HelpButton module="dashboard" />
            {can('clients.create') && (
              <Button variant="outline" size="sm" onClick={() => openClientDialog(true)}>
                <Building2 /> Add client
              </Button>
            )}
            {can('spocs.create') && (
              <Button size="sm" onClick={() => openSpocDialog({})}>
                <UserPlus /> Add SPOC
              </Button>
            )}
          </>
        }
      />

      {/* CommandView reads ?hub= (useSearchParams): Next needs a Suspense boundary for that */}
      {canWork ? (
        <Suspense fallback={null}>
          <CommandView />
        </Suspense>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Your workspace is ready"
          description="Your role doesn’t include client or SPOC access yet. Ask an admin to grant it, or explore the help center."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/help">Open help center</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
