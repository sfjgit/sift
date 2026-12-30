// File: WaDailyPlans.tsx
// Path: src/features/campaigns/WaDailyPlans.tsx
//
// 🔁 Daily plans in WA Create Campaign (CASPA "Repeat daily", 23 Dec 2026):
//   WaRepeatFields   per day in each list · To date · All contacts of the filters · Stop when the contacts finish
//   WaMyPlans        "🔁 My daily plans": progress per list, ⏸ Pause / ▶ Resume / ■ Stop / ✎ Count
//   PlanDialog       behind the numbers: the batches made (and where each is in approval) and the contacts
// Every day's batch is made 2 days ahead by the server and waits in WhatsApp Approvals like any campaign.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CONTROL, Field, SegSwitch } from '@/components/caspa/kit';
import { useConfirm } from '@/components/common/ConfirmProvider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi } from '@/lib/api/endpoints';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaPlan, WaPlanShow, WaPlanStatus } from '@/types/whatsapp';

export const PLAN_MAX_PER_DAY = 5000;

export interface RepeatState {
  perDay: string;
  to: string;
  all: boolean;
  stop: boolean;
}
export const REPEAT_START: RepeatState = { perDay: '200', to: '', all: true, stop: true };

export function WaRepeatFields({
  value: v,
  from,
  onChange,
}: {
  value: RepeatState;
  from: string;
  onChange: (v: RepeatState) => void;
}) {
  const set = (p: Partial<RepeatState>) => onChange({ ...v, ...p });
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5 rounded-lg border bg-muted/40 px-3 py-2.5">
      <Field label="Per day, in each list">
        <input
          type="number"
          min={1}
          max={PLAN_MAX_PER_DAY}
          className={cn(CONTROL, 'w-28')}
          value={v.perDay}
          onChange={e => set({ perDay: e.target.value })}
        />
      </Field>
      <Field label="To date" hint="(optional)">
        <input
          type="date"
          min={from}
          className={CONTROL}
          value={v.to}
          onChange={e => set({ to: e.target.value })}
        />
      </Field>
      <Check
        checked={v.all}
        onChange={all => set({ all })}
        title="Use every contact that matches the filters and the Contact Stage, however many - not only the rows ticked below"
      >
        All contacts of the filters
      </Check>
      <Check
        checked={v.stop}
        onChange={stop => set({ stop })}
        title="When every contact has been planned, the plan ends by itself"
      >
        Stop when the contacts finish
      </Check>
      <p className="basis-full text-muted-foreground">
        From = the Campaign Date above, send time = the Campaign Time. Each day&apos;s batch is made
        2 days ahead and goes for the normal approval.
      </p>
    </div>
  );
}

const STATUS: Record<WaPlanStatus, [string, string]> = {
  active: ['● running', 'text-emerald-700 dark:text-emerald-400'],
  paused: ['⏸ paused', 'text-amber-700 dark:text-amber-400'],
  done: ['✓ finished', 'text-muted-foreground'],
  stopped: ['■ stopped', 'text-red-700 dark:text-red-400'],
};
type Open = { plan: WaPlan; show: WaPlanShow; line?: string };

export function WaMyPlans() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const q = useQuery({ queryKey: ['wa-campaigns', 'plans'], queryFn: waCampaignsApi.plans });
  const [open, setOpen] = useState<Open | null>(null);
  const [count, setCount] = useState<WaPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const change = async (p: WaPlan, body: Parameters<typeof waCampaignsApi.setPlan>[1]) => {
    setBusy(true);
    setErr('');
    try {
      await waCampaignsApi.setPlan(p.id, body);
      setCount(null);
    } catch (e) {
      setErr(toApiError(e).message);
    } finally {
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ['wa-campaigns'] });
    }
  };
  const stop = async (p: WaPlan) => {
    const ok = await confirm({
      title: 'Stop this plan for good?',
      description: 'Batches already made stay in approvals.',
      confirmLabel: '■ Stop',
      destructive: true,
    });
    if (ok) await change(p, { status: 'stopped' });
  };
  if (q.isError)
    return (
      <p className="text-destructive">
        Your daily plans could not load: {toApiError(q.error).message}
      </p>
    );
  const plans = q.data ?? [];
  if (!plans.length) return null; // CASPA: nothing here until there is a plan
  const num = (plan: WaPlan, n: number, show: WaPlanShow, line?: string) => (
    <button
      type="button"
      className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
      title="Open these contacts"
      onClick={() => setOpen({ plan, show, ...(line !== undefined && { line }) })}
    >
      {fmtNumber(n)}
    </button>
  );
  return (
    <div className="space-y-1">
      <b>🔁 My daily plans</b>
      {err && <p className="text-destructive">{err}</p>}
      <div className="crm-box crm-scroll max-h-64">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Message</th>
              <th>Per day / list</th>
              <th>From → To</th>
              <th>Time</th>
              <th>Progress</th>
              <th>Last batch for</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {plans.map(p => (
              <tr key={p.id}>
                <td>
                  {p.message}
                  <div className="text-[11px] text-muted-foreground">
                    {p.lists.map((l, i) => (
                      <span key={l.line}>
                        {i > 0 && ' · '}
                        {l.name} {num(p, l.planned, 'planned', l.line)}/
                        {num(p, l.total, 'all', l.line)}
                      </span>
                    ))}
                  </div>
                  {p.note && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-400">{p.note}</div>
                  )}
                </td>
                <td>{fmtNumber(p.perDay)}</td>
                <td className="whitespace-nowrap">
                  {fmtDate(p.from)} → {p.to ? fmtDate(p.to) : 'until the contacts finish'}
                </td>
                <td>{p.time}</td>
                <td className="whitespace-nowrap">
                  {num(p, p.planned, 'planned')} of {num(p, p.total, 'all')}
                  {p.leftOut > 0 && <> · {num(p, p.leftOut, 'left')} left out</>}
                </td>
                <td className="whitespace-nowrap">{p.lastFor ? fmtDate(p.lastFor) : '-'}</td>
                <td className={cn('font-semibold whitespace-nowrap', STATUS[p.status][1])}>
                  {STATUS[p.status][0]}
                </td>
                <td>
                  {(p.status === 'active' || p.status === 'paused') && (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={busy}
                        onClick={() =>
                          change(p, { status: p.status === 'active' ? 'paused' : 'active' })
                        }
                      >
                        {p.status === 'active' ? '⏸ Pause' : '▶ Resume'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={busy}
                        onClick={() => stop(p)}
                      >
                        ■ Stop
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={busy}
                        title="A new number per day in each list"
                        onClick={() => setCount(p)}
                      >
                        ✎ Count
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <PlanDialog {...open} onClose={() => setOpen(null)} />}
      {count && (
        <CountDialog
          plan={count}
          busy={busy}
          onClose={() => setCount(null)}
          onSave={perDay => change(count, { perDay })}
        />
      )}
    </div>
  );
}

function CountDialog({
  plan,
  busy,
  onClose,
  onSave,
}: {
  plan: WaPlan;
  busy: boolean;
  onClose: () => void;
  onSave: (n: number) => void;
}) {
  const [v, setV] = useState(String(plan.perDay));
  const n = Number(v);
  const ok = Number.isInteger(n) && n >= 1 && n <= PLAN_MAX_PER_DAY;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            if (ok) onSave(n);
          }}
        >
          <DialogHeader>
            <DialogTitle>New number per day in each list</DialogTitle>
            <DialogDescription>
              {plan.message} · 1 to {fmtNumber(PLAN_MAX_PER_DAY)}. Batches already made stay as they
              are.
            </DialogDescription>
          </DialogHeader>
          <input
            type="number"
            autoFocus
            min={1}
            max={PLAN_MAX_PER_DAY}
            aria-label="Per day, in each list"
            className={CONTROL}
            value={v}
            onChange={e => setV(e.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ok || busy}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const SHOW: [WaPlanShow, string][] = [
  ['all', 'All contacts'],
  ['planned', 'In a batch'],
  ['waiting', 'Still waiting'],
  ['left', 'Left out'],
];

function PlanDialog({ plan, show: first, line, onClose }: Open & { onClose: () => void }) {
  const [show, setShow] = useState<WaPlanShow>(first);
  const q = useQuery({
    queryKey: ['wa-campaigns', 'plans', plan.id, show, line ?? ''],
    queryFn: () => waCampaignsApi.plan(plan.id, { show, ...(line !== undefined && { line }) }),
  });
  const d = q.data;
  const list = line === undefined ? null : plan.lists.find(l => l.line === line)?.name;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}>
        <DialogHeader>
          <DialogTitle>🔁 {plan.message}</DialogTitle>
          <DialogDescription>
            Daily plan · {fmtNumber(plan.perDay)} a day in each list · {fmtDate(plan.from)} →{' '}
            {plan.to ? fmtDate(plan.to) : 'until the contacts finish'} at {plan.time}
            {list && ` · only ${list}`}
          </DialogDescription>
        </DialogHeader>
        {q.isError && <p className="text-destructive">{toApiError(q.error).message}</p>}
        <div className="space-y-1 text-xs">
          <b>Batches made{d ? ` (${fmtNumber(d.batches.length)})` : ''}</b>
          <div className="crm-box crm-scroll max-h-[30vh]">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th>Campaign</th>
                  <th>Goes out</th>
                  <th>Contacts</th>
                  <th>Approval</th>
                </tr>
              </thead>
              <tbody>
                {!d?.batches.length && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-muted-foreground">
                      {q.isLoading ? 'Loading…' : 'No batch made yet.'}
                    </td>
                  </tr>
                )}
                {d?.batches.map(b => (
                  <tr key={b.id}>
                    <td>
                      <b>{b.name}</b>
                      <div className="text-[11px] text-muted-foreground">{b.title}</div>
                    </td>
                    <td className="whitespace-nowrap">
                      {fmtDateTime(b.scheduledAt)}
                      {b.sentAt && (
                        <div className="text-[11px] text-muted-foreground">
                          sent {fmtDateTime(b.sentAt)}
                        </div>
                      )}
                    </td>
                    <td>{fmtNumber(b.contacts)}</td>
                    <td>{b.waitingFor ? `waiting for ${b.waitingFor}` : b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <SegSwitch value={show} onChange={v => setShow(v as WaPlanShow)} options={SHOW} />
            {d && (
              <span className="text-muted-foreground">
                <b>{fmtNumber(d.total)}</b> contact{d.total === 1 ? '' : 's'}
                {d.total > d.shown && ` · first ${fmtNumber(d.shown)} shown`}
              </span>
            )}
          </div>
          <div className="crm-box crm-scroll max-h-[50vh]">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th>#</th>
                  <th>Client</th>
                  <th>SPOC</th>
                  <th>Designation</th>
                  <th>List</th>
                  <th>Day</th>
                  <th>Where it is</th>
                </tr>
              </thead>
              <tbody>
                {!d?.contacts.length && (
                  <tr>
                    <td colSpan={7} className="py-4 text-center text-muted-foreground">
                      {q.isLoading ? 'Loading…' : 'No contact here.'}
                    </td>
                  </tr>
                )}
                {d?.contacts.map((c, i) => (
                  <tr key={c.spocId}>
                    <td>{i + 1}</td>
                    <td>
                      <Link className="hover:underline" href={`/clients/${c.clientId}`}>
                        {c.client}
                      </Link>
                    </td>
                    <td>{c.name}</td>
                    <td>{c.designation || '-'}</td>
                    <td className="whitespace-nowrap">{c.list}</td>
                    <td className="whitespace-nowrap">{c.day ? fmtDate(c.day) : '-'}</td>
                    <td className={c.leftOut ? 'text-amber-700 dark:text-amber-400' : ''}>
                      {c.leftOut
                        ? `Left out: ${c.leftOut}`
                        : c.campaign
                          ? `In ${c.campaign}`
                          : 'Waiting for its day'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
