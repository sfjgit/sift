// File: page.tsx
// Path: src/app/(app)/admin/handovers/page.tsx
//
// Handovers (25 Nov 2026): people who left with clients / SPOCs / open tasks still on them, and a way to move
// anyone's work (team changes). The bell / email "X left — reassign" links here with ?user=<id>.

'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { ArrowRightLeft, CheckCircle2, KeyRound, UserMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { UserPicker } from '@/components/pickers/pickers';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { HandoverDialog } from '@/features/handover/HandoverDialog';
import { handoversApi, type PendingHandover } from '@/lib/api/endpoints';

function HandoversPage() {
  const pending = useQuery({ queryKey: ['handovers', 'pending'], queryFn: handoversApi.pending });
  const [open, setOpen] = useState<string | null>(null);
  const [anyone, setAnyone] = useState<string | null>(null);

  // the bell / email link: /admin/handovers?user=<id>
  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get('user');
    // one-time: open the person the link names
     
    if (u) setOpen(u);
  }, []);

  const rows = pending.data ?? [];
  const leavers = rows.filter(r => !r.placeholder);
  const placeholders = rows.filter(r => r.placeholder);

  const section = (
    title: string,
    icon: ReactNode,
    list: PendingHandover[],
    emptyText: string,
    hint?: string
  ) => (
    <section className="rounded-xl border bg-card shadow-card">
      <header className="border-b px-4 py-3">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <span className="rounded-full bg-muted px-2 text-[12px] font-medium tabular">
            {list.length}
          </span>
        </div>
        {hint && <p className="mt-1 text-[12.5px] text-muted-foreground">{hint}</p>}
      </header>
      {pending.isLoading ? (
        <p className="px-4 py-8 text-center text-muted-foreground">Loading…</p>
      ) : !list.length ? (
        <p className="flex items-center justify-center gap-2 px-4 py-8 text-emerald-700">
          <CheckCircle2 className="size-5" /> {emptyText}
        </p>
      ) : (
        <ul className="max-h-[28rem] divide-y overflow-y-auto">
          {list.map(r => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{r.name}</span>
                <span className="block text-[12.5px] text-muted-foreground">
                  {r.placeholder
                    ? 'CASPA account · no login'
                    : `Deactivated ${formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })}`}
                  {r.teamLead &&
                    ` · team lead ${r.teamLead.firstName} ${r.teamLead.lastName ?? ''}`}
                </span>
              </span>
              <span className="flex gap-1.5 text-[12.5px]">
                <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {r.counts.clients} clients
                </span>
                <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                  {r.counts.spocs} SPOCs
                </span>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {r.counts.tasks} tasks
                </span>
              </span>
              <Button size="sm" onClick={() => setOpen(r.id)}>
                <ArrowRightLeft /> Reassign
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <div className="space-y-4">
      <PageHeader
        title="Handovers"
        description="When someone leaves, their clients, SPOCs and open tasks go to someone else here — history is kept on every client."
      />

      {section(
        'Left with work still on them',
        <UserMinus className="size-4 text-rose-600" />,
        leavers,
        'Nobody is waiting — every leaver’s work has a new owner.'
      )}
      {placeholders.length > 0 &&
        section(
          'CASPA accounts without a login',
          <KeyRound className="size-4 text-slate-500" />,
          placeholders,
          '',
          'Imported CASPA staff who have no CRM login yet — nobody left, but their work has no active owner. Hand it to real people here, or give the person a login (Users).'
        )}

      <section className="rounded-xl border bg-card p-4 shadow-card">
        <h2 className="mb-1 text-[15px] font-semibold">Move someone’s work</h2>
        <p className="mb-3 text-[13px] text-muted-foreground">
          For a team change or long leave: pick a person (active or not) to see and hand over their
          clients, SPOCs and tasks.
        </p>
        <div className="flex max-w-xl gap-2">
          <div className="flex-1">
            <UserPicker
              purpose="client_assign"
              value={anyone ?? undefined}
              onChange={v => setAnyone((v as string) || null)}
              placeholder="Pick a person…"
            />
          </div>
          <Button variant="outline" disabled={!anyone} onClick={() => setOpen(anyone)}>
            <ArrowRightLeft /> Open their work
          </Button>
        </div>
      </section>

      <HandoverDialog userId={open} onOpenChange={o => !o && setOpen(null)} />
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.assign">
      <HandoversPage />
    </RequirePermission>
  );
}
