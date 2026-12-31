// File: HandoverBanner.tsx
// Path: src/features/handover/HandoverBanner.tsx
//
// A slim strip at the top of every page (25 Nov 2026) while people who left still hold work — for team
// leads / managers / admins (clients.assign). It stays until every leaver's work has a new owner; not on the
// Handovers page itself. CASPA accounts without a login are listed on that page, not counted here.

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowRightLeft } from 'lucide-react';
import { usePermissions } from '@/features/auth/usePermissions';
import { useQuietStart } from '@/hooks/useQuietStart';
import { handoversApi } from '@/lib/api/endpoints';

export function HandoverBanner() {
  const { can } = usePermissions();
  const pathname = usePathname();
  const allowed = can('clients.assign');
  const quiet = useQuietStart();
  const q = useQuery({
    queryKey: ['handovers', 'pending'],
    queryFn: handoversApi.pending,
    enabled: allowed && quiet,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const rows = (q.data ?? []).filter(r => !r.placeholder);
  if (!allowed || !rows.length || pathname.startsWith('/admin/handovers')) return null;
  const sum = (k: 'clients' | 'spocs' | 'tasks') => rows.reduce((n, r) => n + r.counts[k], 0);
  return (
    <Link
      href="/admin/handovers"
      className="mb-3 flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[13.5px] text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <ArrowRightLeft className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        <b>{rows.length === 1 ? `${rows[0]!.name} left` : `${rows.length} people left`}</b> —{' '}
        {sum('clients')} clients · {sum('spocs')} SPOCs · {sum('tasks')} tasks waiting for a new
        owner
      </span>
      <span className="flex shrink-0 items-center gap-1 rounded-md bg-amber-600 px-2.5 py-0.5 font-semibold text-white">
        Reassign <ArrowRight className="size-3.5" />
      </span>
    </Link>
  );
}
