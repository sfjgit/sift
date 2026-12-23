// File: page.tsx
// Path: src/app/(app)/campaign-approvals/page.tsx
//
// ✅ Campaign Approvals — CASPA apprOverlay (?api=camp_approval). E-mail campaigns pass four levels, SPOC by SPOC:
//   L1 the creator's approver → L2 the sales people of each SPOC's client (their own clients only) →
//   L3 the service line's approver → L4 the final approver.
// Waiting for me / Created by me / All · status · send-date range · service line · pending-date chips · segment tabs.
// On your turn: tick the SPOCs to approve (un-ticked ones are rejected), write the comment(s), Approve; or Reject all.
// Level 3 / 4 may restore SPOCs rejected earlier. n8n is handed only the SPOCs every level approved.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RefreshCw, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PageTitle } from '@/components/common/PageHeader';
import { UserPicker } from '@/components/pickers/pickers';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { MailContentDialog } from '@/features/campaigns/TemplatePreview';
import { campaignApprovalsApi } from '@/lib/api/endpoints';
import { useUrlState } from '@/lib/nav/url-state';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ApprovalBuRule, ApprovalRow, ApprovalRules } from '@/types/campaignApprovals';

const DEFAULTS = { view: 'mine', status: 'pending', from: '', to: '', sl: '', bu: '', seg: '' };
const SEGS = [
  ['', 'All'],
  ['it', 'IT'],
  ['nonit', 'Non-IT'],
  ['itexp', 'IT Expenses'],
  ['impl', 'Implementors'],
  ['donor', 'Donors'],
] as const;
const SELECT =
  'h-8 rounded-md border bg-card px-2 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const ST_CHIP: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-700',
  skipped: 'bg-slate-100 text-slate-500',
  waiting: 'bg-slate-50 text-slate-400',
  restored: 'bg-violet-50 text-violet-700',
  emergency: 'bg-rose-600 text-white',
  passed: 'bg-orange-100 text-orange-800',
};
const ist = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const spocState = (s: string) =>
  s === 'approved'
    ? { label: 'Approved', cls: ST_CHIP.approved }
    : s === 'rejected'
      ? { label: 'Rejected', cls: ST_CHIP.rejected }
      : s.startsWith('pending_approval')
        ? { label: `Waiting L${s.slice(-1)}`, cls: ST_CHIP.pending }
        : { label: s || '—', cls: ST_CHIP.waiting };

function Chip({ s, children }: { s: string; children?: React.ReactNode }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        ST_CHIP[s] ?? ST_CHIP.waiting
      )}
    >
      {children ?? s}
    </span>
  );
}

function ApprovalCard({ r, seg, onDone }: { r: ApprovalRow; seg: string; onDone: () => void }) {
  const tickable = r.recipients.filter(x => x.canTick).map(x => x.spocId);
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(tickable));
  const [restore, setRestore] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [restoreNote, setRestoreNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState<string | null>(null);
  const [open, setOpen] = useState(r.myTurn);
  // BG19 — CASPA's emergency approval: super admins only, with a comment naming who did not act
  const { isSuperAdmin } = usePermissions();
  const [emg, setEmg] = useState(false);
  // BG20 — approved after its send time: a new weekday time for the mail still waiting
  const [slotDate, setSlotDate] = useState(r.slot?.suggested?.date ?? '');
  const [slotTime, setSlotTime] = useState(r.slot?.suggested?.time ?? '');
  const reslot = async () => {
    setBusy(true);
    try {
      await campaignApprovalsApi.reslot(r.id, { date: slotDate, time: slotTime });
      toast.success(`New send time: ${slotDate} ${slotTime}`);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };
  const [emgNote, setEmgNote] = useState('');
  const emergency = async () => {
    setBusy(true);
    try {
      await campaignApprovalsApi.emergency(r.id, { note: emgNote });
      toast.success('Emergency approval done — every waiting SPOC is approved');
      setEmg(false);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const list = seg ? r.recipients.filter(x => x.segments.includes(seg)) : r.recipients;
  const unticked = tickable.filter(id => !ticked.has(id)).length;
  const toggle = (set: Set<string>, id: string, on: boolean) => {
    const n = new Set(set);
    if (on) n.add(id);
    else n.delete(id);
    return n;
  };
  const run = async (act: 'approve' | 'reject') => {
    setBusy(true);
    try {
      if (act === 'approve')
        await campaignApprovalsApi.approve(r.id, {
          spocIds: [...ticked],
          note,
          rejectNote,
          restoreIds: [...restore],
          restoreNote,
        });
      else await campaignApprovalsApi.reject(r.id, { rejectNote: rejectNote || note, note });
      toast.success(act === 'approve' ? 'Approved — passed to the next level' : 'Rejected');
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className={cn(
        'rounded-xl border bg-card',
        r.myTurn && 'border-amber-400 ring-1 ring-amber-300'
      )}
    >
      <button
        type="button"
        className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left"
        onClick={() => setOpen(o => !o)}
      >
        <span className="font-semibold">{r.name}</span>
        {r.title !== r.name && <span className="text-xs text-muted-foreground">{r.title}</span>}
        <span className="rounded bg-cyan-50 px-1.5 text-[11px] font-semibold text-cyan-800">
          {r.serviceLine}
        </span>
        {r.businessUnit && (
          <span
            className="rounded bg-indigo-50 px-1.5 text-[11px] font-semibold text-indigo-800"
            title="Follows the B2G approval chain"
          >
            {r.businessUnit} chain
          </span>
        )}
        <Chip s={r.status}>
          {r.status === 'pending' ? `Pending · level ${r.stage || '—'}` : r.status}
        </Chip>
        {r.imported && (
          <span className="rounded bg-slate-100 px-1.5 text-[11px] text-slate-600">
            decided in CASPA
          </span>
        )}
        {r.oneLevel && (
          <span className="rounded bg-slate-100 px-1.5 text-[11px] text-slate-600">
            Auto-Campaign · 1 level
          </span>
        )}
        {r.myTurn && (
          <span className="rounded bg-amber-400 px-1.5 text-[11px] font-bold text-black">
            your turn · L{r.actLevel}
          </span>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {fmtNumber(r.spocCount)} SPOC{r.spocCount === 1 ? '' : 's'} · sends {ist(r.sendAt)}{' '}
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t px-3 py-3">
          <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="text-muted-foreground">Created by</span> {r.createdBy} ·{' '}
              {ist(r.submittedAt)}
            </div>
            <div>
              <span className="text-muted-foreground">Sender</span> {r.sender ?? '—'}
            </div>
            <div>
              <span className="text-muted-foreground">Template</span> {r.templateType}
              {r.templateName ? ` · ${r.templateName}` : ''}
            </div>
            <div>
              <span className="text-muted-foreground">Category</span> {r.category ?? '—'}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            {r.levels.map(l => (
              <div key={l.n} className="rounded-lg border px-2 py-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <b>Level {l.n}</b> <Chip s={l.status || 'waiting'}>{l.status || '—'}</Chip>
                </div>
                <div className="truncate text-muted-foreground" title={l.user}>
                  {l.n === 2 ? l.user || 'sales person(s) of the clients' : l.user || 'none set'}
                </div>
                {l.at && <div className="text-[11px] text-muted-foreground">{ist(l.at)}</div>}
                {l.note && <div className="mt-0.5 text-[11px] italic">“{l.note}”</div>}
              </div>
            ))}
          </div>
          {r.slot?.passed && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs">
              <span className="text-amber-900">
                ⏰ Approved after its send time ({ist(r.slot.at)}) — the mail has not gone.
                {r.slot.suggested &&
                  ` Next slot: ${r.slot.suggested.date} ${r.slot.suggested.time}.`}
              </span>
              {r.canReslot && (
                <span className="ml-auto flex items-center gap-1.5">
                  <Input
                    type="date"
                    className="h-7 w-36 text-xs"
                    value={slotDate}
                    onChange={e => setSlotDate(e.target.value)}
                  />
                  <Input
                    type="time"
                    className="h-7 w-24 text-xs"
                    value={slotTime}
                    onChange={e => setSlotTime(e.target.value)}
                  />
                  <Button
                    size="xs"
                    disabled={busy || !slotDate || !slotTime}
                    onClick={() => void reslot()}
                  >
                    Set new time
                  </Button>
                </span>
              )}
            </div>
          )}
          {isSuperAdmin && r.status === 'pending' && !r.imported && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-2 py-1.5 text-xs">
              {!emg ? (
                <>
                  <span className="text-rose-800">
                    Stuck? A super admin can approve every waiting SPOC at this level and the levels
                    after it.
                  </span>
                  <Button
                    size="xs"
                    variant="destructive"
                    className="ml-auto"
                    onClick={() => setEmg(true)}
                  >
                    🚨 Emergency approve
                  </Button>
                </>
              ) : (
                <>
                  <Input
                    autoFocus
                    className="h-7 min-w-[260px] flex-1 text-xs"
                    placeholder="Who did not approve, and why it cannot wait (required)"
                    value={emgNote}
                    onChange={e => setEmgNote(e.target.value)}
                  />
                  <Button
                    size="xs"
                    variant="destructive"
                    disabled={busy || emgNote.trim().length < 5}
                    onClick={() => void emergency()}
                  >
                    Approve all waiting
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setEmg(false)}>
                    Cancel
                  </Button>
                </>
              )}
            </div>
          )}
          {r.comments.length > 0 && (
            <ul className="space-y-0.5 rounded-lg bg-muted/40 px-2 py-1.5 text-xs">
              {r.comments.map((c, i) => (
                <li key={i}>
                  <Chip s={c.action}>
                    L{c.level} {c.action}
                  </Chip>{' '}
                  <b>{c.user}</b> · {fmtNumber(c.spocCount)} SPOC{c.spocCount === 1 ? '' : 's'} ·{' '}
                  {ist(c.at)} — {c.comment}
                </li>
              ))}
            </ul>
          )}
          {r.salesOnly && (
            <p className="text-xs text-muted-foreground">
              You see only the SPOCs of your clients ({fmtNumber(r.recipients.length)} of{' '}
              {fmtNumber(r.recipientsTotal)}).
              {r.l2DoneByMe &&
                ' Your SPOCs are decided; other sales people are still deciding theirs.'}
            </p>
          )}

          <div className="crm-box crm-scroll max-h-[55vh]">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  {r.myTurn && (
                    <th className="w-8">
                      <input
                        type="checkbox"
                        title="Tick the SPOCs to approve — unticked ones are rejected"
                        checked={tickable.length > 0 && ticked.size === tickable.length}
                        onChange={e => setTicked(e.target.checked ? new Set(tickable) : new Set())}
                      />
                    </th>
                  )}
                  <th className="w-8">#</th>
                  <th>SPOC</th>
                  <th>Designation</th>
                  <th>Email</th>
                  <th>Client</th>
                  <th>Client category</th>
                  <th title="Business unit · service line">BU · SL</th>
                  <th>Assigned Sales</th>
                  <th>Level 2</th>
                  <th>Status</th>
                  <th>Mail</th>
                  {r.recipients.some(x => x.canRestore) && (
                    <th title="Rejected at an earlier level — tick to approve it again">Restore</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {list.map((x, i) => {
                  const st = spocState(x.approvalStatus);
                  return (
                    <tr key={x.spocId}>
                      {r.myTurn && (
                        <td>
                          {x.canTick && (
                            <input
                              type="checkbox"
                              checked={ticked.has(x.spocId)}
                              onChange={e => setTicked(s => toggle(s, x.spocId, e.target.checked))}
                            />
                          )}
                        </td>
                      )}
                      <td className="text-muted-foreground">{i + 1}</td>
                      <td className="font-medium">{x.name}</td>
                      <td>{x.designation || '—'}</td>
                      <td className="text-xs">{x.email ?? '—'}</td>
                      <td>
                        <Link
                          href={`/clients/${x.clientId}`}
                          target="_blank"
                          className="text-primary hover:underline"
                        >
                          {x.client}
                        </Link>
                      </td>
                      <td>{x.clientCategory || '—'}</td>
                      <td className="whitespace-nowrap text-[11px]">
                        {[x.bu, x.sl].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td>{x.assignedSales || '—'}</td>
                      <td className="text-xs">
                        {x.l2By ||
                          (x.l2Wait ? (
                            <span className="text-amber-700">waiting: {x.l2Wait}</span>
                          ) : (
                            '—'
                          ))}
                      </td>
                      <td>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                            st.cls
                          )}
                          title={
                            x.history
                              .map(
                                h =>
                                  `L${h.level} ${h.action} · ${h.user} · ${ist(h.at)} — ${h.comment}`
                              )
                              .join('\n') || undefined
                          }
                        >
                          {st.label}
                          {x.history.some(h => h.action === 'restored') ? ' · restored' : ''}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-primary hover:underline"
                          title="First mail and follow-ups"
                          onClick={() => setMail(x.spocId)}
                        >
                          📄
                        </button>
                      </td>
                      {r.recipients.some(y => y.canRestore) && (
                        <td>
                          {x.canRestore && (
                            <input
                              type="checkbox"
                              checked={restore.has(x.spocId)}
                              onChange={e => setRestore(s => toggle(s, x.spocId, e.target.checked))}
                            />
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {!list.length && (
                  <tr>
                    <td colSpan={13} className="py-6 text-center text-muted-foreground">
                      No SPOCs in this tab.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {r.recipientsTotal > r.recipients.length && !r.salesOnly && (
            <p className="text-xs text-muted-foreground">
              {fmtNumber(r.recipients.length)} of {fmtNumber(r.recipientsTotal)} SPOCs shown for
              this status.
            </p>
          )}

          {r.myTurn && (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/40 p-2">
              <div className="text-xs font-semibold">
                Level {r.actLevel}: {fmtNumber(ticked.size)} ticked to approve ·{' '}
                {fmtNumber(unticked)} un-ticked (rejected)
                {restore.size ? ` · ${fmtNumber(restore.size)} to restore` : ''}
              </div>
              <div className="grid gap-2 md:grid-cols-3">
                <Textarea
                  rows={2}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Why are the ticked SPOCs approved?"
                />
                <Textarea
                  rows={2}
                  value={rejectNote}
                  onChange={e => setRejectNote(e.target.value)}
                  placeholder="Why are the un-ticked SPOCs rejected?"
                />
                {restore.size > 0 && (
                  <Textarea
                    rows={2}
                    value={restoreNote}
                    onChange={e => setRestoreNote(e.target.value)}
                    placeholder="Why is the designation valid — why are these SPOCs approved again?"
                  />
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-700"
                  disabled={busy}
                  onClick={() => run('reject')}
                >
                  ✗ Reject all
                </Button>
                <Button
                  size="sm"
                  disabled={busy || (!ticked.size && !restore.size)}
                  onClick={() => run('approve')}
                >
                  ✓ Approve ticked
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {mail && (
        <MailContentDialog campaignId={r.campaignId} spocId={mail} onClose={() => setMail(null)} />
      )}
    </section>
  );
}

/** BG16 / BG17 / BG18 — CASPA's B2G lists: its own 4 levels, who may create, pass over after N minutes */
function BuRuleEditor({
  rule,
  names,
  onChange,
}: {
  rule: ApprovalBuRule | null;
  names: Record<string, string>;
  onChange: (r: ApprovalBuRule | null) => void;
}) {
  const blank: ApprovalBuRule = {
    businessUnit: 'B2G',
    peers: {},
    l2UserId: null,
    l3UserId: null,
    l4UserId: null,
    creatorIds: [],
    escalateMinutes: 30,
  };
  const upd = (patch: Partial<ApprovalBuRule>) => onChange({ ...(rule ?? blank), ...patch });
  const peers = Object.entries(rule?.peers ?? {});
  const level = (label: string, key: 'l2UserId' | 'l3UserId' | 'l4UserId', hint: string) => (
    <label className="space-y-0.5 text-xs">
      <span className="font-medium">{label}</span>
      <UserPicker
        value={rule?.[key] ?? null}
        clearable
        placeholder={hint}
        selectedLabel={rule?.[key] ? names[rule[key]] : undefined}
        onChange={v => upd({ [key]: v })}
      />
    </label>
  );
  return (
    <div className="space-y-2 rounded-lg border border-indigo-200 p-3">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={!!rule}
          onChange={e => onChange(e.target.checked ? blank : null)}
        />
        B2G campaigns have their own chain
      </label>
      <p className="text-xs text-muted-foreground">
        A campaign whose SPOCs are all B2G follows this instead: level 1 the creator&apos;s peer,
        level 2 a fixed manager (no sales-person level), level 3 sales head, level 4 final.
      </p>
      {rule && (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {level('Level 2 — manager', 'l2UserId', 'none (skipped)')}
            {level('Level 3 — sales head', 'l3UserId', 'none (skipped)')}
            {level('Level 4 — final', 'l4UserId', 'the creator’s level 4')}
          </div>
          <div className="space-y-1 text-xs">
            <div className="font-medium">Level 1 — each creator&apos;s peer</div>
            {peers.map(([creator, peer], i) => (
              <div key={i} className="flex items-center gap-2">
                <UserPicker
                  value={creator}
                  selectedLabel={names[creator]}
                  onChange={v => {
                    if (!v) return;
                    const next = Object.fromEntries(
                      peers.map(([c, p], j) => (j === i ? [v, p] : [c, p]))
                    );
                    upd({ peers: next });
                  }}
                />
                <span>→</span>
                <UserPicker
                  value={peer}
                  selectedLabel={names[peer]}
                  onChange={v => v && upd({ peers: { ...rule.peers, [creator]: v } })}
                />
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    upd({ peers: Object.fromEntries(peers.filter((_, j) => j !== i)) })
                  }
                >
                  ✕
                </Button>
              </div>
            ))}
            <AddPair onAdd={(c, p) => upd({ peers: { ...rule.peers, [c]: p } })} />
          </div>
          <div className="space-y-1 text-xs">
            <div className="font-medium">
              Who may start B2G campaigns{' '}
              <span className="font-normal text-muted-foreground">(nobody listed = anyone)</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {rule.creatorIds.map(id => (
                <span key={id} className="rounded-full border px-2 py-0.5">
                  {names[id] ?? id.slice(0, 8)}{' '}
                  <button
                    type="button"
                    className="text-muted-foreground"
                    onClick={() => upd({ creatorIds: rule.creatorIds.filter(x => x !== id) })}
                  >
                    ✕
                  </button>
                </span>
              ))}
              <div className="min-w-48">
                <UserPicker
                  value={null}
                  placeholder="add a creator…"
                  onChange={v =>
                    v &&
                    !rule.creatorIds.includes(v) &&
                    upd({ creatorIds: [...rule.creatorIds, v] })
                  }
                />
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            Pass an approver over after
            <Input
              type="number"
              min={0}
              className="h-7 w-20 text-xs"
              value={rule.escalateMinutes}
              onChange={e => upd({ escalateMinutes: Math.max(0, Number(e.target.value) || 0) })}
            />
            minutes idle (0 = never; the last level is never passed over)
          </label>
        </>
      )}
    </div>
  );
}

function AddPair({ onAdd }: { onAdd: (creator: string, peer: string) => void }) {
  const [c, setC] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <UserPicker value={c} placeholder="creator…" onChange={v => setC(v)} />
      <span>→</span>
      <UserPicker
        value={null}
        placeholder="their peer (level 1)…"
        onChange={v => {
          if (c && v) {
            onAdd(c, v);
            setC(null);
          }
        }}
      />
    </div>
  );
}

function RulesDialog({ onClose }: { onClose: () => void }) {
  const q = useQuery({
    queryKey: ['campaign-approvals', 'rules'],
    queryFn: () => campaignApprovalsApi.rules(),
  });
  const [draft, setDraft] = useState<Omit<ApprovalRules, 'names'> | null>(null);
  const [bu, setBu] = useState<ApprovalBuRule | null | undefined>(undefined);
  const buNow = bu === undefined ? (q.data?.buRules?.[0] ?? null) : bu;
  const d = draft ?? (q.data ? { chains: q.data.chains, lines: q.data.lines } : null);
  const names = q.data?.names ?? {};
  const lines = (['CSR', 'KaaS', 'TaaS'] as const).map(
    sl =>
      d?.lines.find(l => l.serviceLine === sl) ?? {
        serviceLine: sl,
        l3UserId: null,
        salesLevel: false,
      }
  );
  const set = (x: Omit<ApprovalRules, 'names'>) => setDraft(x);
  const save = async () => {
    if (!d) return;
    try {
      await campaignApprovalsApi.saveRules({
        chains: d.chains,
        lines,
        buRules: buNow ? [buNow] : [],
      });
      toast.success('Saved — applies to campaigns submitted from now on');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Save failed');
    }
  };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Who approves</DialogTitle>
          <DialogDescription>
            Level 1 and level 4 per creator (the row without a creator is everyone else); level 3
            and the sales-person level (level 2) per service line. A level whose approver is the
            creator passes by itself.
          </DialogDescription>
        </DialogHeader>
        {!d ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-4">
            <div className="crm-box">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Level 1</th>
                    <th>Level 4 (final)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.chains.map((c, i) => {
                    const upd = (patch: Partial<(typeof d.chains)[number]>) =>
                      set({
                        ...d,
                        chains: d.chains.map((x, j) => (j === i ? { ...x, ...patch } : x)),
                      });
                    return (
                      <tr key={i}>
                        <td className="min-w-48">
                          {c.creatorId === null &&
                          i === d.chains.findIndex(x => x.creatorId === null) ? (
                            <span className="text-muted-foreground">Everyone else</span>
                          ) : (
                            <UserPicker
                              value={c.creatorId}
                              selectedLabel={c.creatorId ? names[c.creatorId] : undefined}
                              onChange={v => upd({ creatorId: v })}
                            />
                          )}
                        </td>
                        <td className="min-w-48">
                          <UserPicker
                            value={c.l1UserId}
                            clearable
                            placeholder="none (skipped)"
                            selectedLabel={c.l1UserId ? names[c.l1UserId] : undefined}
                            onChange={v => upd({ l1UserId: v })}
                          />
                        </td>
                        <td className="min-w-48">
                          <UserPicker
                            value={c.l4UserId}
                            selectedLabel={names[c.l4UserId]}
                            onChange={v => v && upd({ l4UserId: v })}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="text-xs text-red-700 hover:underline"
                            onClick={() =>
                              set({ ...d, chains: d.chains.filter((_, j) => j !== i) })
                            }
                          >
                            remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                set({
                  ...d,
                  chains: [
                    ...d.chains,
                    { creatorId: null, l1UserId: null, l4UserId: d.chains[0]?.l4UserId ?? '' },
                  ],
                })
              }
            >
              + Add a creator
            </Button>
            <div className="crm-box">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    <th>Service line</th>
                    <th>Level 3</th>
                    <th>Sales-person level (L2)</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map(l => {
                    const upd = (patch: Partial<typeof l>) =>
                      set({
                        ...d,
                        lines: lines.map(x =>
                          x.serviceLine === l.serviceLine ? { ...x, ...patch } : x
                        ),
                      });
                    return (
                      <tr key={l.serviceLine}>
                        <td className="font-medium">{l.serviceLine}</td>
                        <td className="min-w-48">
                          <UserPicker
                            value={l.l3UserId}
                            clearable
                            placeholder="none (skipped)"
                            selectedLabel={l.l3UserId ? names[l.l3UserId] : undefined}
                            onChange={v => upd({ l3UserId: v })}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={l.salesLevel}
                            onChange={e => upd({ salesLevel: e.target.checked })}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <BuRuleEditor rule={buNow} names={names} onChange={setBu} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={save} disabled={d.chains.some(c => !c.l4UserId)}>
                Save
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CampaignApprovalsPage() {
  const qc = useQueryClient();
  const { isSuperAdmin } = usePermissions();
  // a super admin oversees every approval, so starts on All (useUrlState freezes this on mount)
  const { state: f, set } = useUrlState(isSuperAdmin ? { ...DEFAULTS, view: 'all' } : DEFAULTS);
  const params = useMemo(
    () => Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== '' && k !== 'seg')),
    [f]
  );
  const q = useQuery({
    queryKey: ['campaign-approvals', params],
    queryFn: () => campaignApprovalsApi.list(params),
    placeholderData: prev => prev,
  });
  const d = q.data;
  const [rules, setRules] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['campaign-approvals'] });
    void qc.invalidateQueries({ queryKey: ['campaign-approvals-count'] });
  };
  const segCount = (s: string) =>
    d
      ? d.rows.reduce(
          (a, r) =>
            a + (s ? r.recipients.filter(x => x.segments.includes(s)).length : r.recipients.length),
          0
        )
      : 0;

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <PageTitle hint="CASPA Campaign Approvals">✅ Campaign Approvals</PageTitle>
          <p className="text-xs text-muted-foreground">
            Level 1 creator&apos;s approver → level 2 sales person of each client → level 3 service
            line → level 4 final · only approved SPOCs are sent{d ? ` · ${d.me.name}` : ''}
          </p>
        </div>
        {d?.me.admin && (
          <Button size="sm" variant="outline" onClick={() => setRules(true)}>
            <Settings2 /> Who approves
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <div className="flex rounded-md border">
          {(
            [
              ['mine', 'Waiting for me'],
              ['created', 'Created by me'],
              ['all', 'All'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => set({ view: v })}
              className={cn(
                'px-3 py-1 text-xs font-semibold',
                f.view === v ? 'bg-cyan-700 text-white' : 'hover:bg-muted'
              )}
            >
              {l}
            </button>
          ))}
        </div>
        {d?.me.segments && (
          <div
            className="flex rounded-md border"
            title="Split the SPOCs by client industry (this screen only)"
          >
            {SEGS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => set({ seg: v })}
                className={cn(
                  'px-2 py-1 text-xs',
                  f.seg === v ? 'bg-slate-700 text-white' : 'hover:bg-muted'
                )}
              >
                {l} <span className="opacity-70">{fmtNumber(segCount(v))}</span>
              </button>
            ))}
          </div>
        )}
        <select className={SELECT} value={f.status} onChange={e => set({ status: e.target.value })}>
          <option value="any">Any status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          {d?.me.isL34 && (
            <option value="restored">Restored (rejected, then approved again)</option>
          )}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          Send date from
          <Input
            type="date"
            className="h-8 w-36 text-xs"
            value={f.from}
            onChange={e => set({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          to
          <Input
            type="date"
            className="h-8 w-36 text-xs"
            value={f.to}
            onChange={e => set({ to: e.target.value })}
          />
        </label>
        {(d?.me.isL4 || d?.me.admin) && (
          <select className={SELECT} value={f.sl} onChange={e => set({ sl: e.target.value })}>
            <option value="">All service lines</option>
            <option value="CSR">CSR</option>
            <option value="KaaS">KaaS</option>
            <option value="TaaS">TaaS</option>
          </select>
        )}
        <select className={SELECT} value={f.bu} onChange={e => set({ bu: e.target.value })}>
          <option value="">All business units</option>
          <option value="B2G">B2G only</option>
        </select>
        <Button size="sm" variant="outline" onClick={() => set({ from: '', to: '' })}>
          All dates
        </Button>
        <Button size="sm" variant="outline" onClick={refresh}>
          <RefreshCw /> Refresh
        </Button>
        {q.isFetching && <span className="text-xs text-muted-foreground">Loading…</span>}
      </div>

      {d && d.pendingDates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Waiting for you, by send date:</span>
          {d.pendingDates.map(x => (
            <button
              key={x.date}
              type="button"
              title={`${x.n} campaign(s) sending on ${x.date} wait for your approval`}
              onClick={() => set({ view: 'mine', status: 'pending', from: x.date, to: x.date })}
              className={cn(
                'rounded-full border px-2 py-0.5',
                f.from === x.date && f.to === x.date
                  ? 'border-amber-500 bg-amber-100'
                  : 'bg-card hover:bg-muted'
              )}
            >
              {new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              })}{' '}
              <b>{x.n}</b>
            </button>
          ))}
        </div>
      )}

      {q.isError && (
        <p className="text-sm text-destructive">Could not load: {(q.error as Error).message}</p>
      )}
      {d && !d.rows.length && (
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          {f.view === 'mine'
            ? 'Nothing is waiting for your approval.'
            : 'No campaigns for these filters.'}
        </p>
      )}
      <div className="space-y-2">
        {d?.rows.map(r => (
          <ApprovalCard
            key={`${r.id}|${r.stage}|${r.actLevel}|${r.status}`}
            r={r}
            seg={f.seg}
            onDone={refresh}
          />
        ))}
      </div>

      {rules && <RulesDialog onClose={() => setRules(false)} />}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <CampaignApprovalsPage />
    </RequirePermission>
  );
}
