// File: WaitingAlert.tsx
// Path: src/components/shell/WaitingAlert.tsx
//
// CASPA's "🔔 N things waiting for you" (combined dashboard, polled every 2 min): how many of MY
// replies can be answered now, MY call-priority SPOCs not called yet, MY overdue tasks. Each line
// opens its screen. Hidden when nothing is waiting.
// G11: + WhatsApp campaigns waiting for MY approval (CASPA wa_camp_approval&act=count — the e-mail-born ones are
// left out, as CASPA), opening the hub's 💬 WhatsApp → ✅ Approvals.

'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  BellRing,
  CalendarClock,
  CheckCheck,
  MessageCircle,
  MessagesSquare,
  PhoneCall,
  TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { usePermissions } from '@/features/auth/usePermissions';
import { campaignApprovalsApi, repliesApi, waCampaignsApi } from '@/lib/api/endpoints';

export function WaitingAlert() {
  const { can } = usePermissions();
  const q = useQuery({
    queryKey: ['waiting'],
    queryFn: () => repliesApi.waiting(),
    refetchInterval: 120_000,
    enabled: can('spocs.read'),
  });
  // e-mail campaigns waiting for my approval (CASPA camp_approval&act=count), and the CSR ones sending within 24 h
  const ap = useQuery({
    queryKey: ['campaign-approvals-count'],
    queryFn: () => campaignApprovalsApi.count(),
    refetchInterval: 120_000,
    enabled: can('spocs.read'),
  });
  // same key as WaApprovals.useWaApprCount, so the tab badge and this line share one request
  const wa = useQuery({
    queryKey: ['wa-campaigns', 'count'],
    queryFn: waCampaignsApi.count,
    refetchInterval: 120_000,
    enabled: can('spocs.read'),
  });
  const urgent = useQuery({
    queryKey: ['campaign-approvals-count', 'urgent'],
    queryFn: () => campaignApprovalsApi.urgent(),
    refetchInterval: 120_000,
    enabled: can('spocs.read') && (ap.data?.mine ?? 0) > 0,
  });
  const d = q.data;
  const approvals = ap.data?.mine ?? 0;
  const waApprovals = wa.data?.mine ?? 0;
  const total = (d ? d.replies + d.calls + d.overdueTasks : 0) + approvals + waApprovals;
  const u = urgent.data;
  if (!total) return null;
  const lines = [
    {
      n: approvals,
      href: '/campaign-approvals',
      icon: CheckCheck,
      text: (n: number) => `${n} e-mail campaign${n === 1 ? '' : 's'} waiting for your approval`,
    },
    {
      n: waApprovals,
      href: '/dashboard?hub=wa-approvals',
      icon: MessageCircle,
      text: (n: number) => `${n} WhatsApp campaign${n === 1 ? '' : 's'} waiting for your approval`,
    },
    {
      n: d?.replies ?? 0,
      href: '/replies?status=answerable',
      icon: MessagesSquare,
      text: (n: number) => `${n} repl${n === 1 ? 'y' : 'ies'} to answer`,
    },
    {
      n: d?.calls ?? 0,
      href: '/call-priority',
      icon: PhoneCall,
      text: (n: number) => `${n} SPOC${n === 1 ? '' : 's'} to call from yesterday’s campaigns`,
    },
    {
      n: d?.overdueTasks ?? 0,
      href: '/dashboard',
      icon: CalendarClock,
      text: (n: number) => `${n} overdue task${n === 1 ? '' : 's'}`,
    },
  ].filter(l => l.n > 0);
  return (
    <>
      {u && u.n > 0 && (
        <Link
          href="/campaign-approvals"
          className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700"
          title={u.camps.map(c => `${c.name} · level ${c.level}`).join('\n')}
        >
          <TriangleAlert className="size-4" /> {u.n} CSR campaign{u.n === 1 ? '' : 's'} send within{' '}
          {u.hours} h — approve now
        </Link>
      )}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="gap-1 border-amber-400 text-amber-700 hover:bg-amber-50 dark:text-amber-300"
            title="Things waiting for you"
          >
            <BellRing className="size-4" />
            <span className="tabular-nums">{total}</span>
            <span className="max-lg:hidden">waiting</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-2">
          <p className="px-2 pb-1 text-xs font-semibold text-muted-foreground">
            {total} things waiting for you
          </p>
          <ul>
            {lines.map(l => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <l.icon className="size-4 text-muted-foreground" /> {l.text(l.n)}
                </Link>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </>
  );
}
