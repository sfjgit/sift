// File: HandoverDialog.tsx
// Path: src/features/handover/HandoverDialog.tsx
//
// Hand a person's work to someone else (28 Nov 2026, v4) — four guided steps:
//   ① Receiver   who gets it first: their card (role, team lead, what they hold, clients they already share).
//   ② Clients    table of the person's clients with a status each: To transfer · Already with them (only their
//                SPOCs and works move) · Transferred → X on date [Reverse] · SPOCs only. Ticking a client also
//                ticks the person's SPOCs there.
//   ③ SPOCs      table of only the person's SPOCs (one handler each): To transfer · Transferred → X [Reverse].
//   ④ Review     exactly what moves and what stays; pending works (open / in progress / overdue, meetings) move
//                on their own with their SPOC or client — never picked by hand; done works stay as history.
// A summary card stays in view. Every transfer is recorded (Handover + items) — that is what Reverse undoes.

'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNowStrict } from 'date-fns';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ContactRound,
  Database,
  ListChecks,
  Loader2,
  Mail,
  Phone,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { UserPicker } from '@/components/pickers/pickers';
import { handoversApi, type HandoverReceiver } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import { TRANSFER_STATE, WORK_STATE, workState, type TransferState } from '@/lib/workStatus';
import { cn } from '@/lib/utils';

type Step = 1 | 2 | 3 | 4;
const STEPS: { n: Step; label: string; icon: typeof UserCheck }[] = [
  { n: 1, label: 'Who receives', icon: UserCheck },
  { n: 2, label: 'Clients', icon: Building2 },
  { n: 3, label: 'SPOCs', icon: ContactRound },
  { n: 4, label: 'Review & hand over', icon: ListChecks },
];
const ago = (d?: string | null) =>
  d ? formatDistanceToNowStrict(new Date(d), { addSuffix: true }) : '—';
const full = (p: { firstName: string; lastName: string | null }) =>
  `${p.firstName} ${p.lastName ?? ''}`.trim();
const Chip = ({ tone, children }: { tone: string; children: React.ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap',
      tone
    )}
  >
    {children}
  </span>
);

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className={cn('rounded-lg border px-2.5 py-1.5', tone)}>
      <p className="text-[18px] leading-6 font-bold tabular">{value}</p>
      <p className="text-[11.5px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ReceiverCard({ r }: { r: HandoverReceiver }) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        r.canReceive
          ? 'border-sky-200 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/30'
          : 'border-rose-300 bg-rose-50'
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-600 text-[14px] font-bold text-white">
          {r.name
            .split(' ')
            .map(w => w[0])
            .slice(0, 2)
            .join('')}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{r.name}</p>
          <p className="truncate text-[12.5px] text-muted-foreground">
            {[r.designation, r.role].filter(Boolean).join(' · ') || '—'}
            {r.teamLead && ` · team lead ${r.teamLead}`}
          </p>
          <p className="truncate text-[12px] text-muted-foreground">{r.email}</p>
        </div>
        {r.canReceive ? (
          <Chip tone="bg-emerald-50 text-emerald-700 border-emerald-200">
            <CheckCircle2 className="size-3.5" /> Can receive
          </Chip>
        ) : (
          <Chip tone="bg-rose-100 text-rose-700 border-rose-300">
            <AlertTriangle className="size-3.5" /> {r.warning}
          </Chip>
        )}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Stat label="clients now" value={r.clients} />
        <Stat label="SPOCs now" value={r.spocs} />
        <Stat
          label="pending works"
          value={r.pendingWorks}
          tone={r.overdueWorks ? 'border-rose-200' : ''}
        />
        <Stat
          label="shared clients"
          value={r.commonClients}
          tone={r.commonClients ? 'border-sky-300' : ''}
        />
      </div>
      {r.overdueWorks > 0 && (
        <p className="mt-1.5 text-[12px] text-rose-700">
          {r.overdueWorks} of their works are already overdue — check their load.
        </p>
      )}
      {r.commonClients > 0 && (
        <p className="mt-1 text-[12px] text-sky-800 dark:text-sky-300">
          {r.commonClients} client{r.commonClients === 1 ? ' is' : 's are'} already theirs too — for
          those only the SPOCs and works move.
        </p>
      )}
    </div>
  );
}

export function HandoverDialog({
  userId,
  onOpenChange,
}: {
  userId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>(1);
  const [to, setTo] = useState<{ id: string; name: string } | null>(null);
  const [selC, setSelC] = useState<Set<string>>(new Set());
  const [selS, setSelS] = useState<Set<string>>(new Set());
  const [cShow, setCShow] = useState<'todo' | 'done' | 'all'>('todo');
  const [sShow, setSShow] = useState<'picked' | 'todo' | 'done'>('picked');
  const [find, setFind] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{
    clients: number;
    spocs: number;
    works: number;
    name: string;
  } | null>(null);

  const q = useQuery({
    queryKey: ['handover', userId, to?.id ?? null],
    queryFn: () => handoversApi.holdings(userId!, to?.id),
    enabled: !!userId,
  });
  const rq = useQuery({
    queryKey: ['handover-receiver', to?.id, userId],
    queryFn: () => handoversApi.receiver(to!.id, userId!),
    enabled: !!to && !!userId,
  });
  const d = q.data;
  const r = rq.data;

  const clientName = useMemo(() => new Map((d?.clients ?? []).map(c => [c.id, c.name])), [d]);
  const spocName = useMemo(() => new Map((d?.spocs ?? []).map(s => [s.id, full(s)])), [d]);
  const pendingClients = (d?.clients ?? []).filter(
    c => c.status === 'PENDING' || c.status === 'ALREADY_THEIRS'
  );
  const pendingSpocs = (d?.spocs ?? []).filter(s => s.status === 'PENDING');
  const doneItems =
    (d?.clients ?? []).filter(c => c.status === 'TRANSFERRED').length +
    (d?.spocs ?? []).filter(s => s.status === 'TRANSFERRED').length;

  // the works that will move on their own: of a picked SPOC, else at a picked client
  const moving = useMemo(
    () => (d?.works ?? []).filter(w => (w.spocId && selS.has(w.spocId)) || selC.has(w.clientId)),
    [d, selC, selS]
  );
  const movingBy = (k: 'OVERDUE' | 'MEETING') =>
    k === 'MEETING'
      ? moving.filter(w => w.kind === 'MEETING').length
      : moving.filter(w => workState(w) === 'OVERDUE').length;
  const alreadyTheirs = [...selC].filter(
    id => d?.clients.find(c => c.id === id)?.status === 'ALREADY_THEIRS'
  ).length;

  const needle = find.trim().toLowerCase();
  const clientRows = (d?.clients ?? []).filter(c => {
    if (needle && !c.name.toLowerCase().includes(needle)) return false;
    if (cShow === 'todo')
      return (
        c.status === 'PENDING' ||
        c.status === 'ALREADY_THEIRS' ||
        (c.status === 'NOT_ASSIGNED' && c.theirSpocs > 0)
      );
    if (cShow === 'done') return c.status === 'TRANSFERRED';
    return true;
  });
  const spocRows = (d?.spocs ?? [])
    .filter(s => {
      if (
        needle &&
        !full(s).toLowerCase().includes(needle) &&
        !(clientName.get(s.clientId) ?? '').toLowerCase().includes(needle)
      )
        return false;
      if (sShow === 'done') return s.status === 'TRANSFERRED';
      if (sShow === 'todo') return s.status === 'PENDING';
      return s.status === 'PENDING' && (selC.has(s.clientId) || selS.has(s.id));
    })
    .sort((a, b) =>
      (clientName.get(a.clientId) ?? '').localeCompare(clientName.get(b.clientId) ?? '')
    );

  const tickClient = (id: string, on: boolean) => {
    setSelC(cur => {
      const n = new Set(cur);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    // their SPOCs at that client go along (can be unticked in step 3)
    const theirs = pendingSpocs.filter(s => s.clientId === id).map(s => s.id);
    if (theirs.length)
      setSelS(cur => {
        const n = new Set(cur);
        for (const s of theirs) {
          if (on) n.add(s);
          else n.delete(s);
        }
        return n;
      });
  };
  const tickSpoc = (id: string, on: boolean) =>
    setSelS(cur => {
      const n = new Set(cur);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const reverse = async (itemId: string, what: string) => {
    try {
      const res = await handoversApi.reverse(itemId);
      const extra = [
        res.reversed === 'CLIENT' && res.spocs ? `${res.spocs} SPOCs` : '',
        res.works ? `${res.works} pending works` : '',
      ].filter(Boolean);
      toast.success(
        `${what}${extra.length ? ` (with ${extra.join(' and ')})` : ''} is back with ${d?.user.name} — transfer again when ready`
      );
      await Promise.all(
        [['handover'], ['handovers'], ['handover-receiver'], ['clients'], ['spocs']].map(k =>
          qc.invalidateQueries({ queryKey: k })
        )
      );
    } catch (e) {
      toast.error((e as ApiError).message);
    }
  };

  const execute = async () => {
    if (!userId || !to) return;
    setBusy(true);
    try {
      const res = await handoversApi.handOver(userId, {
        toUserId: to.id,
        clientIds: [...selC],
        spocIds: [...selS],
        note: note.trim() || null,
      });
      setDone({ ...res.moved, name: res.to.name });
      setSelC(new Set());
      setSelS(new Set());
      setNote('');
      await Promise.all(
        [['handover'], ['handovers'], ['handover-receiver'], ['clients'], ['spocs']].map(k =>
          qc.invalidateQueries({ queryKey: k })
        )
      );
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const canNext = step === 1 ? !!r?.canReceive : step === 2 || step === 3 ? true : false;
  const nothing = selC.size + selS.size === 0;
  const empty =
    d && !pendingClients.length && !pendingSpocs.length && !d.works.length && !doneItems;

  // ── the summary card (always in view) ──
  const summary = (
    <aside className="hidden min-h-0 flex-col gap-2.5 overflow-y-auto xl:flex">
      <div className="rounded-xl border bg-card p-3">
        <p className="text-[11.5px] font-semibold text-muted-foreground uppercase">From</p>
        <p className="text-[15px] font-bold">{d?.user.name ?? '…'}</p>
        <p className="text-[12px] text-muted-foreground">
          {d?.user.isActive === false ? 'Deactivated' : 'Active'}
          {d?.user.teamLead && ` · team lead ${d.user.teamLead}`}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Stat label="clients left" value={pendingClients.length} />
          <Stat label="SPOCs left" value={pendingSpocs.length} />
          <Stat label="pending works" value={d?.works.length ?? 0} />
        </div>
        {doneItems > 0 && (
          <p className="mt-1.5 text-[12px] text-emerald-700">
            {doneItems} already transferred earlier
          </p>
        )}
      </div>
      <div className="rounded-xl border bg-card p-3">
        <p className="mb-1 text-[11.5px] font-semibold text-muted-foreground uppercase">To</p>
        {r ? (
          <ReceiverCard r={r} />
        ) : (
          <p className="text-[13px] text-muted-foreground">Pick who receives (step 1).</p>
        )}
      </div>
      <div className={cn('rounded-xl border bg-card p-3', !nothing && 'ring-2 ring-primary/30')}>
        <p className="mb-1.5 text-[11.5px] font-semibold text-muted-foreground uppercase">
          This transfer
        </p>
        <ul className="space-y-1 text-[13px]">
          <li className="flex justify-between">
            <span>Clients</span>
            <b className="tabular">
              {selC.size}
              {alreadyTheirs > 0 && (
                <span className="font-normal text-muted-foreground">
                  {' '}
                  ({alreadyTheirs} already theirs)
                </span>
              )}
            </b>
          </li>
          <li className="flex justify-between">
            <span>SPOCs</span>
            <b className="tabular">{selS.size}</b>
          </li>
          <li className="flex justify-between">
            <span>Pending works — move on their own</span>
            <b className="tabular">{moving.length}</b>
          </li>
          {moving.length > 0 && (
            <li className="flex gap-1.5 pl-2 text-[12px] text-muted-foreground">
              {movingBy('OVERDUE') > 0 && (
                <span className="text-rose-700">{movingBy('OVERDUE')} overdue</span>
              )}
              {movingBy('MEETING') > 0 && <span>{movingBy('MEETING')} meetings</span>}
            </li>
          )}
          <li className="flex justify-between text-muted-foreground">
            <span>Done works — stay as history</span>
            <b className="tabular">{d?.doneWorks ?? 0}</b>
          </li>
        </ul>
      </div>
    </aside>
  );

  return (
    <Dialog open={!!userId} onOpenChange={onOpenChange}>
      <DialogContent className="top-2 right-2 bottom-2 left-2 flex h-auto w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-2.5 p-3 sm:max-w-none sm:p-4">
        <div className="flex flex-wrap items-center gap-x-3 pr-8">
          <DialogTitle className="text-[18px]">
            Hand over {d ? `${d.user.name}’s` : ''} work
          </DialogTitle>
          <DialogDescription className="text-[13px]">
            Pick who receives → their clients → their SPOCs → review. Pending works follow on their
            own.
          </DialogDescription>
        </div>

        {/* steps */}
        <div className="flex shrink-0 gap-1 overflow-x-auto rounded-xl bg-muted p-1">
          {STEPS.map(s => {
            const reachable = s.n === 1 || !!r?.canReceive;
            return (
              <button
                key={s.n}
                type="button"
                disabled={!reachable}
                onClick={() => setStep(s.n)}
                className={cn(
                  'flex min-w-fit flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors disabled:opacity-40',
                  step === s.n
                    ? 'bg-card text-primary shadow-sm'
                    : step > s.n
                      ? 'text-emerald-700'
                      : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span
                  className={cn(
                    'grid size-6 place-items-center rounded-full text-[12px]',
                    step === s.n
                      ? 'bg-primary text-primary-foreground'
                      : step > s.n
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-background'
                  )}
                >
                  {step > s.n ? <CheckCircle2 className="size-3.5" /> : s.n}
                </span>
                <span className={cn(step !== s.n && 'hidden sm:inline')}>{s.label}</span>
              </button>
            );
          })}
        </div>

        {q.isLoading ? (
          <p className="flex flex-1 items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading their clients, SPOCs and works…
          </p>
        ) : empty ? (
          <p className="flex flex-1 items-center justify-center gap-2 text-[16px] text-emerald-700">
            <CheckCircle2 className="size-6" /> Nothing left with {d?.user.name} — all handed over.
          </p>
        ) : (
          <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
            <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card">
              {done && (
                <div className="flex flex-wrap items-center gap-2 border-b bg-emerald-50 px-3 py-2 text-[13.5px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <CheckCircle2 className="size-4" />
                  Handed to <b>{done.name}</b>: {done.clients} clients · {done.spocs} SPOCs ·{' '}
                  {done.works} pending works.
                  <span className="text-emerald-700">They see the works on their Today list.</span>
                  <button
                    type="button"
                    className="ml-auto font-semibold underline"
                    onClick={() => {
                      setDone(null);
                      setTo(null);
                      setStep(1);
                    }}
                  >
                    Transfer the rest to someone else
                  </button>
                </div>
              )}

              {/* ① who receives */}
              {step === 1 && (
                <div className="grid gap-4 overflow-y-auto p-3 sm:p-4 lg:grid-cols-2 [&>*]:min-w-0">
                  <div>
                    <p className="mb-1 text-[15px] font-semibold">Who receives the work?</p>
                    <p className="mb-2 text-[13px] text-muted-foreground">
                      Pick the person first — the next steps show which clients they already have
                      and what would move.
                    </p>
                    <UserPicker
                      purpose="client_assign"
                      value={to?.id}
                      selectedLabel={r?.name ?? to?.name}
                      onChange={(v, o) => {
                        setTo(v ? { id: v, name: o?.label ?? 'Selected person' } : null);
                        setSelC(new Set());
                        setSelS(new Set());
                      }}
                      placeholder="Search a person…"
                    />
                    {rq.isLoading && (
                      <p className="mt-3 flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" /> Checking them…
                      </p>
                    )}
                    {r && (
                      <div className="mt-3">
                        <ReceiverCard r={r} />
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-dashed p-3 text-[13px]">
                    <p className="mb-1.5 font-semibold">What a transfer does</p>
                    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                      <li>
                        <b>Clients</b>: {d?.user.name} comes off each picked client; the receiver
                        goes on (unless already on it).
                      </li>
                      <li>
                        <b>SPOCs</b>: one handler each — the picked SPOCs get the receiver as
                        handler.
                      </li>
                      <li>
                        <b>Pending works</b> (open, in progress, overdue tasks, calls, meetings)
                        move by themselves with their SPOC or client and appear on the receiver’s
                        Today list.
                      </li>
                      <li>
                        <b>Done works</b> and every note, call and status change stay under{' '}
                        {d?.user.name}’s name — the history.
                      </li>
                      <li>
                        Each transfer is recorded; a mistake can be <b>reversed</b> per client or
                        SPOC.
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {/* ② clients */}
              {step === 2 && (
                <>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-b p-2">
                    <div className="relative w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={find}
                        onChange={e => setFind(e.target.value)}
                        placeholder="Find a client…"
                        className="h-8 w-full rounded-md border bg-card pr-2 pl-7 text-[13px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex rounded-md border p-0.5 text-[12.5px]">
                      {(
                        [
                          ['todo', 'To transfer'],
                          ['done', 'Transferred'],
                          ['all', 'All'],
                        ] as const
                      ).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setCShow(k)}
                          className={cn(
                            'rounded px-2.5 py-0.5 font-medium',
                            cShow === k
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground'
                          )}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => pendingClients.forEach(c => tickClient(c.id, true))}
                    >
                      Tick all to transfer ({pendingClients.length})
                    </Button>
                    <span className="ml-auto text-[12.5px] text-muted-foreground">
                      Ticking a client also ticks {d?.user.name}’s SPOCs there.
                    </span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[13.5px]">
                      <thead className="sticky top-0 z-10 bg-muted">
                        <tr className="text-left text-[11.5px] text-muted-foreground uppercase">
                          <th className="w-9 border-b px-2 py-2" />
                          <th className="border-b px-2 py-2">Client</th>
                          <th className="border-b px-2 py-2">Kind · BU</th>
                          <th className="border-b px-2 py-2">Status</th>
                          <th className="border-b px-2 py-2 text-right">Their SPOCs</th>
                          <th className="border-b px-2 py-2">Pending works</th>
                          <th className="border-b px-2 py-2">Also on it</th>
                          <th className="border-b px-2 py-2">Last activity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientRows.map(c => {
                          const tickable = c.status === 'PENDING' || c.status === 'ALREADY_THEIRS';
                          return (
                            <tr
                              key={c.id}
                              className={cn('hover:bg-accent/40', selC.has(c.id) && 'bg-primary/5')}
                            >
                              <td className="border-b px-2 py-2">
                                {tickable && (
                                  <Checkbox
                                    checked={selC.has(c.id)}
                                    onCheckedChange={v => tickClient(c.id, !!v)}
                                    aria-label={`Tick ${c.name}`}
                                  />
                                )}
                              </td>
                              <td className="max-w-96 border-b px-2 py-2 font-semibold">
                                <span className="line-clamp-2">{c.name}</span>
                              </td>
                              <td className="border-b px-2 py-2 text-[12.5px] text-muted-foreground">
                                {c.kind}
                                {c.businessUnit && ` · ${c.businessUnit.name}`}
                              </td>
                              <td className="border-b px-2 py-2">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <Chip tone={TRANSFER_STATE[c.status as TransferState].tone}>
                                    {c.status === 'ALREADY_THEIRS'
                                      ? `Already with ${to?.name.split(' ')[0] ?? 'them'}`
                                      : TRANSFER_STATE[c.status as TransferState].label}
                                  </Chip>
                                  {c.transfer && (
                                    <>
                                      <span className="text-[12px] text-muted-foreground">
                                        → {c.transfer.to.name} ·{' '}
                                        {format(new Date(c.transfer.at), 'd MMM')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void reverse(c.transfer!.itemId, c.name)}
                                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-rose-700 hover:underline"
                                      >
                                        <RotateCcw className="size-3" /> Reverse
                                      </button>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className="border-b px-2 py-2 text-right tabular">
                                <b>{c.theirSpocs}</b>
                                <span className="text-muted-foreground"> / {c.totalSpocs}</span>
                              </td>
                              <td className="border-b px-2 py-2 text-[12.5px]">
                                {c.works.pending ? (
                                  <span className="flex flex-wrap gap-1">
                                    <Chip tone={WORK_STATE.OPEN.tone}>
                                      {c.works.pending} pending
                                    </Chip>
                                    {c.works.overdue > 0 && (
                                      <Chip tone={WORK_STATE.OVERDUE.tone}>
                                        {c.works.overdue} overdue
                                      </Chip>
                                    )}
                                    {c.works.meetings > 0 && (
                                      <span className="text-muted-foreground">
                                        {c.works.meetings} meetings
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="max-w-56 border-b px-2 py-2 text-[12.5px] text-muted-foreground">
                                <span className="line-clamp-1">
                                  {c.others.map(o => o.name).join(', ') || '—'}
                                </span>
                              </td>
                              <td className="border-b px-2 py-2 text-[12.5px] whitespace-nowrap text-muted-foreground">
                                {ago(c.lastActivity)}
                              </td>
                            </tr>
                          );
                        })}
                        {!clientRows.length && (
                          <tr>
                            <td
                              colSpan={8}
                              className="px-3 py-10 text-center text-muted-foreground"
                            >
                              {cShow === 'done'
                                ? 'Nothing transferred yet.'
                                : 'No clients to transfer.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* ③ SPOCs — only theirs */}
              {step === 3 && (
                <>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-b p-2">
                    <div className="relative w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={find}
                        onChange={e => setFind(e.target.value)}
                        placeholder="Find a SPOC or client…"
                        className="h-8 w-full rounded-md border bg-card pr-2 pl-7 text-[13px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex rounded-md border p-0.5 text-[12.5px]">
                      {(
                        [
                          ['picked', 'Picked'],
                          ['todo', `All theirs to transfer (${pendingSpocs.length})`],
                          ['done', 'Transferred'],
                        ] as const
                      ).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSShow(k)}
                          className={cn(
                            'rounded px-2.5 py-0.5 font-medium',
                            sShow === k
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground'
                          )}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <span className="ml-auto text-[12.5px] text-muted-foreground">
                      Only {d?.user.name}’s SPOCs — other people’s SPOCs at these clients stay with
                      them.
                    </span>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[13.5px]">
                      <thead className="sticky top-0 z-10 bg-muted">
                        <tr className="text-left text-[11.5px] text-muted-foreground uppercase">
                          <th className="w-9 border-b px-2 py-2" />
                          <th className="border-b px-2 py-2">SPOC</th>
                          <th className="border-b px-2 py-2">Client</th>
                          <th className="border-b px-2 py-2">Contact</th>
                          <th className="border-b px-2 py-2">Sales status</th>
                          <th className="border-b px-2 py-2">Pending works</th>
                          <th className="border-b px-2 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {spocRows.map(s => (
                          <tr
                            key={s.id}
                            className={cn('hover:bg-accent/40', selS.has(s.id) && 'bg-primary/5')}
                          >
                            <td className="border-b px-2 py-2">
                              {s.status === 'PENDING' && (
                                <Checkbox
                                  checked={selS.has(s.id)}
                                  onCheckedChange={v => tickSpoc(s.id, !!v)}
                                  aria-label={`Tick ${full(s)}`}
                                />
                              )}
                            </td>
                            <td className="border-b px-2 py-2">
                              <span className="block font-semibold">{full(s)}</span>
                              <span className="block text-[12px] text-muted-foreground">
                                {s.designation ?? '—'}
                              </span>
                            </td>
                            <td className="max-w-72 border-b px-2 py-2 text-[12.5px]">
                              <span className="line-clamp-2">
                                {clientName.get(s.clientId) ?? '—'}
                              </span>
                              {!selC.has(s.clientId) &&
                                d?.clients.find(c => c.id === s.clientId)?.status === 'PENDING' && (
                                  <span className="text-[11.5px] text-amber-700">
                                    client not picked — the client stays
                                  </span>
                                )}
                            </td>
                            <td className="border-b px-2 py-2 text-[12.5px]">
                              {s.email && (
                                <span className="flex items-center gap-1 break-all">
                                  <Mail className="size-3 shrink-0 text-muted-foreground" />
                                  {s.email}
                                </span>
                              )}
                              {s.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="size-3 shrink-0 text-muted-foreground" />
                                  {s.phone}
                                </span>
                              )}
                              {!s.email && !s.phone && (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="border-b px-2 py-2">{s.salesStatus ?? '—'}</td>
                            <td className="border-b px-2 py-2 text-[12.5px]">
                              {s.works.pending ? (
                                <span className="flex gap-1">
                                  <Chip tone={WORK_STATE.OPEN.tone}>{s.works.pending}</Chip>
                                  {s.works.overdue > 0 && (
                                    <Chip tone={WORK_STATE.OVERDUE.tone}>
                                      {s.works.overdue} overdue
                                    </Chip>
                                  )}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="border-b px-2 py-2">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <Chip tone={TRANSFER_STATE[s.status].tone}>
                                  {TRANSFER_STATE[s.status].label}
                                </Chip>
                                {s.transfer && (
                                  <>
                                    <span className="text-[12px] text-muted-foreground">
                                      → {s.transfer.to.name}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void reverse(s.transfer!.itemId, full(s))}
                                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-rose-700 hover:underline"
                                    >
                                      <RotateCcw className="size-3" /> Reverse
                                    </button>
                                  </>
                                )}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {!spocRows.length && (
                          <tr>
                            <td
                              colSpan={7}
                              className="px-3 py-10 text-center text-muted-foreground"
                            >
                              {sShow === 'picked'
                                ? `No SPOCs of ${d?.user.name} at the picked clients — pick clients in step 2, or see “All theirs”.`
                                : sShow === 'done'
                                  ? 'No SPOCs transferred yet.'
                                  : `${d?.user.name} handles no other SPOCs.`}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* ④ review */}
              {step === 4 && (
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                  {nothing ? (
                    <p className="py-10 text-center text-muted-foreground">
                      Nothing picked yet — go back to steps 2 and 3.
                    </p>
                  ) : (
                    <>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="rounded-xl border">
                          <p className="border-b bg-muted/60 px-3 py-1.5 text-[12px] font-semibold text-muted-foreground uppercase">
                            Clients ({selC.size})
                          </p>
                          <ul className="max-h-56 divide-y overflow-y-auto">
                            {[...selC].map(id => {
                              const c = d!.clients.find(x => x.id === id)!;
                              return (
                                <li
                                  key={id}
                                  className="flex items-center gap-2 px-3 py-1.5 text-[13px]"
                                >
                                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                                  <Chip
                                    tone={
                                      c.status === 'ALREADY_THEIRS'
                                        ? TRANSFER_STATE.ALREADY_THEIRS.tone
                                        : TRANSFER_STATE.PENDING.tone
                                    }
                                  >
                                    {c.status === 'ALREADY_THEIRS'
                                      ? 'already theirs'
                                      : 'new for them'}
                                  </Chip>
                                </li>
                              );
                            })}
                            {!selC.size && (
                              <li className="px-3 py-3 text-[13px] text-muted-foreground">
                                No clients — only SPOCs move.
                              </li>
                            )}
                          </ul>
                        </div>
                        <div className="rounded-xl border">
                          <p className="border-b bg-muted/60 px-3 py-1.5 text-[12px] font-semibold text-muted-foreground uppercase">
                            SPOCs ({selS.size})
                          </p>
                          <ul className="max-h-56 divide-y overflow-y-auto">
                            {[...selS].map(id => {
                              const s = d!.spocs.find(x => x.id === id)!;
                              return (
                                <li
                                  key={id}
                                  className="flex items-center gap-2 px-3 py-1.5 text-[13px]"
                                >
                                  <span className="min-w-0 flex-1 truncate">
                                    <b>{full(s)}</b>{' '}
                                    <span className="text-muted-foreground">
                                      · {clientName.get(s.clientId)}
                                    </span>
                                  </span>
                                </li>
                              );
                            })}
                            {!selS.size && (
                              <li className="px-3 py-3 text-[13px] text-muted-foreground">
                                No SPOCs.
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>
                      <div className="rounded-xl border">
                        <p className="border-b bg-muted/60 px-3 py-1.5 text-[12px] font-semibold text-muted-foreground uppercase">
                          Pending works moving on their own ({moving.length})
                        </p>
                        {moving.length ? (
                          <table className="w-full text-[13px]">
                            <tbody>
                              {moving.map(w => {
                                const st = workState(w);
                                return (
                                  <tr key={w.id} className="border-t">
                                    <td className="px-3 py-1.5">
                                      <Chip tone={WORK_STATE[st].tone}>{WORK_STATE[st].label}</Chip>
                                    </td>
                                    <td className="px-2 py-1.5 text-[12px] text-muted-foreground">
                                      {w.kind.toLowerCase()}
                                    </td>
                                    <td className="px-2 py-1.5 font-medium">{w.title}</td>
                                    <td className="px-2 py-1.5 text-[12.5px] text-muted-foreground">
                                      {w.dueAt
                                        ? format(new Date(w.dueAt), 'd MMM, h:mm a')
                                        : 'no date'}
                                    </td>
                                    <td className="px-2 py-1.5 text-[12.5px] text-muted-foreground">
                                      {w.spocId && selS.has(w.spocId)
                                        ? `with SPOC ${spocName.get(w.spocId)}`
                                        : `with client ${clientName.get(w.clientId)}`}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        ) : (
                          <p className="px-3 py-3 text-[13px] text-muted-foreground">
                            No pending works on these.
                          </p>
                        )}
                      </div>
                      <div className="rounded-xl border border-dashed p-3 text-[12.5px]">
                        <p className="mb-1 flex items-center gap-1.5 font-semibold">
                          <Database className="size-4" /> What changes in the CRM
                        </p>
                        <ul className="grid gap-x-6 gap-y-0.5 text-muted-foreground md:grid-cols-2">
                          <li>
                            • <b>ClientAssignment</b> — {d?.user.name}’s rows end; {to?.name} gets
                            new rows ({selC.size - alreadyTheirs} new)
                          </li>
                          <li>
                            • <b>ClientSpoc.handler</b> → {to?.name} for {selS.size} SPOCs
                          </li>
                          <li>
                            • <b>ClientSpocAssignment</b> — the old spell ends, a new one starts
                            (history)
                          </li>
                          <li>
                            • <b>WorkTask.assignee</b> → {to?.name} for {moving.length} pending
                            works
                          </li>
                          <li>
                            • <b>ClientActivity</b> — “Handed over from … to …” on each client
                          </li>
                          <li>
                            • <b>Handover</b> + items — the record behind Reverse
                          </li>
                          <li>• {to?.name} gets a bell notification + an email</li>
                          <li>• Done works, notes and calls stay under {d?.user.name}</li>
                        </ul>
                      </div>
                      <input
                        value={note}
                        onChange={e => setNote(e.target.value)}
                        maxLength={300}
                        placeholder="Note for the timeline (optional), e.g. Ravi left on 25 Nov"
                        className="h-9 w-full rounded-md border bg-card px-2.5 text-[13.5px] outline-none focus:border-primary"
                      />
                    </>
                  )}
                </div>
              )}

              {/* small screens: the summary in one line (the full card sits on the right on wide screens) */}
              <div className="flex shrink-0 flex-wrap gap-x-3 gap-y-0.5 border-t bg-muted/40 px-3 py-1.5 text-[12px] text-muted-foreground xl:hidden">
                <span>
                  {d?.user.name} →{' '}
                  <b className="text-foreground">{to?.name ?? 'pick who receives'}</b>
                </span>
                <span>
                  picked: <b className="text-foreground">{selC.size}</b> clients ·{' '}
                  <b className="text-foreground">{selS.size}</b> SPOCs ·{' '}
                  <b className="text-foreground">{moving.length}</b> works move on their own
                </span>
              </div>
              {/* step buttons */}
              <div className="flex shrink-0 items-center gap-2 border-t p-2.5">
                <Button
                  variant="outline"
                  onClick={() => setStep(s => (s > 1 ? ((s - 1) as Step) : s))}
                  disabled={step === 1}
                >
                  <ArrowLeft /> Back
                </Button>
                <span className="flex-1 text-center text-[12.5px] text-muted-foreground">
                  {step === 1
                    ? r?.canReceive
                      ? 'Next: their clients'
                      : 'Pick who receives the work'
                    : step === 2
                      ? `${selC.size} clients picked`
                      : step === 3
                        ? `${selS.size} SPOCs picked`
                        : `${selC.size} clients · ${selS.size} SPOCs · ${moving.length} works`}
                </span>
                {step < 4 ? (
                  <Button onClick={() => setStep(s => (s + 1) as Step)} disabled={!canNext}>
                    Next <ArrowRight />
                  </Button>
                ) : (
                  <Button
                    onClick={() => void execute()}
                    disabled={nothing || busy || !r?.canReceive}
                  >
                    {busy ? <Loader2 className="animate-spin" /> : <ArrowRight />} Hand over to{' '}
                    {to?.name.split(' ')[0]}
                  </Button>
                )}
              </div>
            </section>
            {summary}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
