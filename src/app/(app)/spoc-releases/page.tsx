// File: page.tsx
// Path: src/app/(app)/spoc-releases/page.tsx
//
// SPOC release / takeover requests — CASPA approve_spocs.php. A lead works the queue: someone
// asked to give up a SPOC (RELEASE) or claim one (TAKEOVER); approve or reject with a comment.
// CASPA's columns are kept: SPOC · Client · Source · Requested · Wanted to release · Reason ·
// Outcome · Decided by/on · Comment.
//
// It is the request-driven sibling of Assignments: an approved request changes the owner and
// shows up in Assignments → History like any other move.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Check, Inbox, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { UserAvatar } from '@/components/common/UserAvatar';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAction } from '@/hooks/useResource';
import { spocReleaseApi } from '@/lib/api/endpoints';
import { fmtDateTime, fullName } from '@/lib/format';
import type { SpocReleaseRequest, SpocReleaseStatus } from '@/types/spocRelease';

type Box = 'to_decide' | 'mine' | 'all';

const STATUS: Record<SpocReleaseStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

function DecideButtons({ req, onDone }: { req: SpocReleaseRequest; onDone: () => void }) {
  const [note, setNote] = useState('');
  const decide = useAction(
    (decision: 'APPROVED' | 'REJECTED') =>
      spocReleaseApi.decide(req.id, decision, note.trim() || undefined),
    {
      onSuccess: (_r, d) => {
        toast.success(d === 'APPROVED' ? 'Approved' : 'Rejected');
        onDone();
      },
    }
  );
  return (
    <div className="flex items-center gap-1.5">
      <Input
        value={note}
        onChange={e => setNote(e.target.value)}
        placeholder="Comment (optional)"
        className="h-8 w-40"
      />
      <Button
        size="xs"
        variant="outline"
        disabled={decide.isPending}
        onClick={() => decide.mutate('REJECTED')}
      >
        <Undo2 /> Reject
      </Button>
      <Button size="xs" disabled={decide.isPending} onClick={() => decide.mutate('APPROVED')}>
        <Check /> Approve
      </Button>
    </div>
  );
}

function SpocReleasesPage() {
  const { can } = usePermissions();
  const { user } = useAuth();
  const [picked, setBox] = useState<Box | null>(null);
  const [text, setText] = useState('');
  const canDecide = can('spocs.assign');
  // "To decide" is only for people who decide; everyone else starts on their own requests
  const box: Box =
    picked && (picked !== 'to_decide' || canDecide) ? picked : canDecide ? 'to_decide' : 'mine';

  const q = useQuery({
    queryKey: ['spoc-releases', box],
    queryFn: () => spocReleaseApi.list({ box }),
  });
  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data ?? []).filter(
      r =>
        !t ||
        [fullName(r.spoc), r.spoc.client.name, r.reason, fullName(r.requestedBy)].some(v =>
          v.toLowerCase().includes(t)
        )
    );
  }, [q.data, text]);

  const cancel = useAction((id: string) => spocReleaseApi.cancel(id), {
    success: 'Request withdrawn',
    onSuccess: () => void q.refetch(),
  });

  const boxes: { value: Box; label: string }[] = [
    ...(canDecide ? [{ value: 'to_decide' as Box, label: 'To decide' }] : []),
    { value: 'mine', label: 'Raised by me' },
    { value: 'all', label: 'All' },
  ];

  return (
    <div className="space-y-3">
      <div>
        <PageTitle hint="Requests to give up a SPOC (release) or claim one (takeover). A lead decides.">
          SPOC release requests
        </PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          An approved request changes the owner and shows in{' '}
          <Link href="/assignments" className="font-medium text-primary hover:underline">
            Assignments → History
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={box} onChange={setBox} options={boxes} />
        <Input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Search SPOC, client, reason…"
          className="h-9 max-w-xs"
        />
      </div>

      {q.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : !rows.length ? (
        <EmptyState
          icon={Inbox}
          title={box === 'to_decide' ? 'Nothing waiting on you' : 'No requests here'}
          description={
            box === 'to_decide'
              ? 'Release and takeover requests from your team show up here to approve.'
              : undefined
          }
        />
      ) : (
        <div className="crm-box">
          <div className="crm-scroll">
            <table className="crm-sheet">
              <thead>
                <tr>
                  <th scope="col">Kind</th>
                  <th scope="col">SPOC</th>
                  <th scope="col">Client</th>
                  <th scope="col">Source</th>
                  <th scope="col">Requested</th>
                  <th scope="col">By / current owner</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Outcome</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td>
                      <Pill tone={r.kind === 'RELEASE' ? 'info' : 'violet'}>
                        {r.kind === 'RELEASE' ? 'Release' : 'Takeover'}
                      </Pill>
                    </td>
                    <td className="max-w-48">
                      <Link
                        href={`/spocs/${r.spoc.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {fullName(r.spoc)}
                      </Link>
                      {r.spoc.designation && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {r.spoc.designation}
                        </span>
                      )}
                    </td>
                    <td className="max-w-40">
                      <Link href={`/clients/${r.spoc.client.id}`} className="hover:text-primary">
                        {r.spoc.client.name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {r.spoc.source?.label ?? '—'}
                    </td>
                    <td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[13px]">
                        <UserAvatar person={r.requestedBy} size="xs" /> {fullName(r.requestedBy)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        owner: {fullName(r.currentOwner)}
                      </span>
                    </td>
                    <td className="max-w-56 whitespace-pre-wrap text-[13px]">{r.reason}</td>
                    <td className="min-w-56">
                      {r.status === 'PENDING' ? (
                        canDecide && box === 'to_decide' ? (
                          <DecideButtons req={r} onDone={() => void q.refetch()} />
                        ) : r.requestedBy.id === user?.id ? (
                          <Button
                            size="xs"
                            variant="ghost"
                            disabled={cancel.isPending}
                            onClick={() => cancel.mutate(r.id)}
                          >
                            Withdraw
                          </Button>
                        ) : (
                          <Pill tone="warning">Pending</Pill>
                        )
                      ) : (
                        <span>
                          <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill>
                          {r.decidedBy && (
                            <span className="block text-xs text-muted-foreground">
                              by {fullName(r.decidedBy)}
                              {r.decidedAt ? ` · ${fmtDateTime(r.decidedAt)}` : ''}
                            </span>
                          )}
                          {r.decisionNote && (
                            <span className="block text-xs text-muted-foreground">
                              “{r.decisionNote}”
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <SpocReleasesPage />
    </RequirePermission>
  );
}
