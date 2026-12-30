// File: WaApprovals.tsx
// Path: src/features/campaigns/WaApprovals.tsx
//
// G4 — CASPA's WhatsApp Approvals (view_spoc_csr_dashboard.php wapcLoad / wapcRender / wapcAct, ?api=wa_camp_approval
// list / count / approve / reject): Waiting for me · I created · All, a status filter, one row per SPOC under each
// campaign. The pending approver ticks the SPOCs to keep (un-ticked are rejected) and must write a comment; Reject
// turns the whole campaign down. Level 2's approval releases it: only the approved SPOCs go, at the scheduled time.
// Type switch (CASPA, 23 Dec): All types / WhatsApp only / Email → WhatsApp (one level, either WAEM approver), a badge on
// every row (also 🔁 Daily plan), 👁 View message, and several campaigns approved or rejected together. 25 a page.
// G6 — 📜 My WhatsApp campaigns (CASPA wxCampHistOverlay): the campaigns I created and where each is in approval.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePermissions } from '@/features/auth/usePermissions';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CONTROL, Field, PICK_BTN, SectionHead, SegSwitch } from '@/components/caspa/kit';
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
import { Textarea } from '@/components/ui/textarea';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi, whatsappApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaApproval } from '@/types/whatsapp';
import { WaPhonePreview } from './WaCreate';
import { WaPager } from './WhatsAppHub';

type View = 'mine' | 'created' | 'all';
const VIEWS: [View, string][] = [
  ['mine', 'Waiting for me'],
  ['created', 'I created'],
  ['all', 'All'],
];

const ST_CLS: Record<string, string> = {
  approved: 'bg-emerald-100 text-emerald-800',
  sent: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-800',
  waiting: 'bg-slate-100 text-slate-700',
  skipped: 'bg-slate-100 text-slate-500',
};
export function StBadge({ s }: { s: string }) {
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${ST_CLS[s] ?? 'bg-muted'}`}>
      {s === 'waiting' ? 'waiting for L1' : s || '-'}
    </span>
  );
}
export function LevelCell({ n, r }: { n: 1 | 2; r: WaApproval }) {
  const l = n === 1 ? r.l1 : r.l2;
  if (n === 1 && l.status === 'skipped')
    return <span className="text-muted-foreground">— not needed —</span>;
  return (
    <div className="space-y-0.5">
      <div>{l.name ?? '-'}</div>
      <StBadge s={l.status} />
      {l.at && <div className="text-[10px] text-muted-foreground">{fmtDateTime(l.at)}</div>}
      {l.note && <div className="text-[10px] text-muted-foreground">“{l.note}”</div>}
    </div>
  );
}

/** the count on the tab: campaigns waiting for me now */
export function useWaApprCount() {
  return useQuery({
    queryKey: ['wa-campaigns', 'count'],
    queryFn: waCampaignsApi.count,
    refetchInterval: 120_000,
  });
}

const KINDS: [string, string][] = [
  ['all', 'All types'],
  ['sched', 'WhatsApp only'],
  ['email', 'Email → WhatsApp'],
];
const PER_PAGE = 25;

function KindBadges({ r }: { r: WaApproval }) {
  const cls = 'inline-block rounded-full px-2 py-px text-[11px] font-semibold whitespace-nowrap';
  return (
    <div className="my-0.5 flex flex-wrap gap-1">
      {r.kind === 'email' ? (
        <span className={cn(cls, 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300')}>
          ✉ E-mail → WhatsApp
        </span>
      ) : (
        <span
          className={cn(
            cls,
            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
          )}
        >
          💬 WhatsApp only
        </span>
      )}
      {r.daily && (
        <span
          className={cn(cls, 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300')}
        >
          🔁 Daily plan
        </span>
      )}
    </div>
  );
}

/** one campaign, or several picked ones; `except` = the un-ticked contacts, which are rejected */
type Item = { r: WaApproval; except: string[]; total: number };
type Act = { kind: 'approve' | 'reject'; items: Item[] };

export function WaApprovalsPane({
  initial,
}: {
  initial?: { view?: View; status?: string } | undefined;
}) {
  const qc = useQueryClient();
  const { isSuperAdmin } = usePermissions();
  // a super admin oversees every approval, so starts on All
  const [view, setView] = useState<View>(initial?.view ?? (isSuperAdmin ? 'all' : 'mine'));
  const [status, setStatus] = useState(initial?.status ?? 'any');
  const [kind, setKind] = useState('all');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [see, setSee] = useState<WaApproval | null>(null);
  const [untick, setUntick] = useState<Record<string, Set<string>>>({}); // per campaign: SPOCs un-ticked (= reject)
  const [act, setAct] = useState<Act | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const count = useWaApprCount();
  const list = useQuery({
    queryKey: ['wa-campaigns', 'list', view, status, kind],
    queryFn: () => waCampaignsApi.list({ view, status, kind }),
  });
  const all = useMemo(() => list.data ?? [], [list.data]);
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const at = Math.min(page, pages); // the last page may be gone after a decision
  const rows = all.slice((at - 1) * PER_PAGE, at * PER_PAGE);
  const mine = all.filter(r => r.myTurn);
  const picks = mine.filter(r => picked.has(r.id));
  const mineHere = rows.filter(r => r.myTurn);
  const herePicked = mineHere.length > 0 && mineHere.every(r => picked.has(r.id));
  const pickMany = (rs: WaApproval[], on: boolean) =>
    setPicked(p => {
      const n = new Set(p);
      rs.forEach(r => (on ? n.add(r.id) : n.delete(r.id)));
      return n;
    });
  const show = (f: () => void) => {
    f();
    setPage(1);
    setPicked(new Set());
  };
  const pendingAt = (r: WaApproval) => (r.level === 1 ? 'pending_approval1' : 'pending_approval2');
  const tickable = (r: WaApproval) =>
    r.myTurn ? r.recipients.filter(x => x.status === pendingAt(r)).map(x => x.spocId) : [];
  const ticked = (r: WaApproval, id: string) => !untick[r.id]?.has(id);
  const toggle = (r: WaApproval, id: string) =>
    setUntick(u => {
      const s = new Set(u[r.id]);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return { ...u, [r.id]: s };
    });
  const tickAll = (r: WaApproval, on: boolean) =>
    setUntick(u => ({ ...u, [r.id]: on ? new Set() : new Set(tickable(r)) }));

  const open = (kind: Act['kind'], rs: WaApproval[]) => {
    const items = rs.map(r => {
      const can = tickable(r);
      return { r, except: can.filter(id => !ticked(r, id)), total: can.length };
    });
    const none = items.filter(x => x.total > 0 && x.except.length === x.total);
    if (kind === 'approve' && none.length)
      return setMsg({
        ok: false,
        text:
          rs.length > 1
            ? `In ${fmtNumber(none.length)} picked campaign(s) no contact is ticked. Tick the contacts to approve (or un-pick the campaign).`
            : 'Tick at least one contact to approve (or use Reject for the whole campaign).',
      });
    setAct({ kind, items });
  };
  const done = async (text: string, ok = true) => {
    setMsg({ ok, text });
    setAct(null);
    setPicked(new Set());
    await qc.invalidateQueries({ queryKey: ['wa-campaigns'] });
  };

  return (
    <div className="space-y-2">
      <SectionHead>
        WhatsApp approvals{' '}
        <small className="text-[11px] font-normal tracking-normal normal-case">
          scheduled WhatsApp campaigns: Level 1 → Level 2 → sent automatically at the scheduled time
        </small>
      </SectionHead>
      <div className="flex flex-wrap items-end gap-3">
        <SegSwitch
          value={view}
          onChange={v => show(() => setView(v as View))}
          options={VIEWS.map(([v, l]) => [
            v,
            v === 'mine' && count.data?.mine ? `${l} (${count.data.mine})` : l,
          ])}
        />
        <SegSwitch
          title="Which kind of WhatsApp campaign"
          value={kind}
          onChange={v => show(() => setKind(v))}
          options={KINDS}
        />
        <Field label="Status">
          <select
            className={CONTROL}
            value={status}
            onChange={e => show(() => setStatus(e.target.value))}
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="any">Any</option>
          </select>
        </Field>
        <Button size="sm" className={PICK_BTN} onClick={() => void list.refetch()}>
          ↻ Refresh
        </Button>
      </div>
      <p>
        {fmtNumber(all.length)} WhatsApp campaign(s) · pending_approval1 → pending_approval2 →
        approved / rejected
      </p>
      {mine.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-3 py-1.5">
          <span>
            <b>{fmtNumber(picks.length)}</b> campaign{picks.length === 1 ? '' : 's'} selected{' '}
            <span className="text-muted-foreground">
              ({fmtNumber(mine.length)} waiting for you - tick the box in the table header to pick
              this whole page)
            </span>
          </span>
          <span className="ml-auto flex gap-2">
            <Button size="sm" disabled={!picks.length} onClick={() => open('approve', picks)}>
              ✔ Approve selected
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={!picks.length}
              onClick={() => open('reject', picks)}
            >
              ✘ Reject selected
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!picks.length}
              onClick={() => setPicked(new Set())}
            >
              Clear selection
            </Button>
          </span>
        </div>
      )}
      {msg && <p className={msg.ok ? 'text-emerald-700' : 'text-destructive'}>{msg.text}</p>}
      {list.isError && <p className="text-destructive">{toApiError(list.error).message}</p>}
      <div className="crm-box crm-scroll max-h-[60vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="whitespace-nowrap">
                {mineHere.length > 0 && (
                  <input
                    type="checkbox"
                    className="mr-1 align-middle"
                    aria-label="Select every campaign on this page that is waiting for you"
                    title="Select every campaign on this page that is waiting for you"
                    checked={herePicked}
                    onChange={e => pickMany(mineHere, e.target.checked)}
                  />
                )}
                #
              </th>
              <th>Campaign</th>
              <th>Message</th>
              <th>Scheduled</th>
              <th>Created by</th>
              <th title="Tick to approve - un-ticked are rejected">✔</th>
              <th>Client</th>
              <th>Client Category</th>
              <th title="Business unit · service line">BU · SL</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Mobile</th>
              <th>Approval</th>
              <th>Level 1</th>
              <th>Level 2</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {(list.isLoading || !rows.length) && (
              <tr>
                <td colSpan={17} className="py-6 text-center text-muted-foreground">
                  {list.isLoading
                    ? 'Loading…'
                    : view === 'mine'
                      ? 'Nothing is waiting for your approval.'
                      : 'No WhatsApp campaigns here.'}
                </td>
              </tr>
            )}
            {rows.map((r, i) => {
              const rec = r.recipients.length ? r.recipients : [null];
              const span = rec.length;
              const can = new Set(tickable(r));
              return rec.map((x, k) => (
                <tr key={`${r.id}-${x?.spocId ?? k}`} className={k === 0 ? 'border-t-2' : ''}>
                  {k === 0 && (
                    <>
                      <td rowSpan={span} className="align-top whitespace-nowrap">
                        {r.myTurn && (
                          <input
                            type="checkbox"
                            className="mr-1 align-middle"
                            aria-label={`Pick ${r.campaignNo ?? r.campaignName}`}
                            title="Pick this campaign"
                            checked={picked.has(r.id)}
                            onChange={e => pickMany([r], e.target.checked)}
                          />
                        )}
                        {(at - 1) * PER_PAGE + i + 1}
                      </td>
                      <td rowSpan={span} className="align-top">
                        <b title={r.campaignName}>{r.campaignNo ?? r.campaignName}</b>
                        <KindBadges r={r} />
                        <div className="text-[10px] text-muted-foreground">
                          {fmtNumber(r.spocCount)} SPOC(s) · created {fmtDateTime(r.createdAt)}
                          {r.spocCount > r.recipients.length &&
                            r.recipients.length >= 1000 &&
                            ` · first ${fmtNumber(r.recipients.length)} shown`}
                        </div>
                        {r.myTurn && can.size > 1 && (
                          <label className="mt-1 flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={!untick[r.id]?.size}
                              onChange={e => tickAll(r, e.target.checked)}
                            />
                            select all
                          </label>
                        )}
                      </td>
                      <td rowSpan={span} className="align-top">
                        {r.message || '-'}
                        {r.message && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-1 h-6 px-1.5 text-[11px]"
                            title="See the picture and the text that will be sent"
                            onClick={() => setSee(r)}
                          >
                            👁 View message
                          </Button>
                        )}
                      </td>
                      <td rowSpan={span} className="align-top whitespace-nowrap">
                        {fmtDateTime(r.scheduledAt)}
                        {r.sentAt && (
                          <div className="text-[10px] text-muted-foreground">
                            sent {fmtDateTime(r.sentAt)}
                          </div>
                        )}
                      </td>
                      <td rowSpan={span} className="align-top">
                        {r.createdBy ?? '-'}
                      </td>
                    </>
                  )}
                  {x ? (
                    <>
                      <td>
                        {can.has(x.spocId) ? (
                          <input
                            type="checkbox"
                            checked={ticked(r, x.spocId)}
                            onChange={() => toggle(r, x.spocId)}
                          />
                        ) : x.status === 'rejected' ? (
                          <span className="text-destructive" title="Rejected">
                            ✘
                          </span>
                        ) : x.status === 'approved' ? (
                          <span className="text-emerald-700" title="Approved">
                            ✔
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <Link className="hover:underline" href={`/clients/${x.clientId}`}>
                          {x.client || '-'}
                        </Link>
                      </td>
                      <td>{x.category || '-'}</td>
                      <td className="whitespace-nowrap text-[11px]">
                        {[x.bu, x.sl].filter(Boolean).join(' · ') || '-'}
                      </td>
                      <td>{x.name || '-'}</td>
                      <td>{x.designation || '-'}</td>
                      <td className="whitespace-nowrap font-mono">{x.mobile}</td>
                      <td className="text-[10px] text-muted-foreground">{x.status}</td>
                    </>
                  ) : (
                    <td colSpan={8} className="text-muted-foreground">
                      — no recipients —
                    </td>
                  )}
                  {k === 0 && (
                    <>
                      <td rowSpan={span} className="align-top">
                        <LevelCell n={1} r={r} />
                      </td>
                      <td rowSpan={span} className="align-top">
                        <LevelCell n={2} r={r} />
                      </td>
                      <td rowSpan={span} className="align-top">
                        <StBadge s={r.status} />
                      </td>
                      <td rowSpan={span} className="align-top">
                        {r.myTurn && (
                          <div className="flex flex-col gap-1">
                            <Button size="sm" onClick={() => open('approve', [r])}>
                              ✔ Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => open('reject', [r])}
                            >
                              ✘ Reject
                            </Button>
                          </div>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
      <WaPager
        page={at}
        more={at < pages}
        note={`Page ${at} of ${pages} · ${PER_PAGE} campaigns a page`}
        onPage={setPage}
      />
      {act && <DecideDialog act={act} onClose={() => setAct(null)} onDone={done} />}
      {see && <SeeMessage r={see} onClose={() => setSee(null)} />}
    </div>
  );
}

/** what the campaign will send, as the phone shows it */
function SeeMessage({ r, onClose }: { r: WaApproval; onClose: () => void }) {
  const msgs = useQuery({ queryKey: ['whatsapp', 'messages'], queryFn: whatsappApi.messages });
  const m = msgs.data?.find(x => x.id === r.messageId);
  if (m) return <WaPhonePreview m={m} onClose={onClose} />;
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{r.message}</DialogTitle>
          <DialogDescription>
            {msgs.isLoading
              ? 'Loading the message…'
              : msgs.isError
                ? toApiError(msgs.error).message
                : 'This message is not switched on any more, so its preview is not available here.'}
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

/** CASPA (7 Dec 2026): the comment is required for approve and for reject; one comment for all picked campaigns */
function DecideDialog({
  act,
  onClose,
  onDone,
}: {
  act: Act;
  onClose: () => void;
  onDone: (text: string, ok?: boolean) => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { kind, items } = act;
  const many = items.length > 1;
  const { r, except, total } = items[0]!;
  const nameOf = (x: WaApproval) => x.campaignNo ?? x.campaignName;
  const parts = items.filter(x => x.except.length).length;
  const decide = async (x: Item) => {
    if (kind === 'reject') {
      await waCampaignsApi.reject(x.r.id, note.trim());
      return `${nameOf(x.r)} rejected.`;
    }
    const d = await waCampaignsApi.approve(x.r.id, {
      ...(x.except.length > 0 && { exceptIds: x.except }),
      note: note.trim(),
    });
    const rej = d.rejected ? ` · ${fmtNumber(d.rejected)} contact(s) rejected` : '';
    return d.status === 'approved'
      ? `Approved - ${fmtNumber(d.released ?? 0)} contact(s) will be sent at the scheduled time${rej}.`
      : d.status === 'rejected'
        ? 'Rejected (no contact was left).'
        : `Approved at level 1 - ${fmtNumber(d.approved ?? 0)} sent to level 2${rej}.`;
  };
  async function go() {
    if (!note.trim()) return setErr('A comment is required.');
    setBusy(true);
    setErr('');
    if (!many) {
      try {
        onDone(await decide(items[0]!));
      } catch (e) {
        setErr(toApiError(e).message);
        setBusy(false);
      }
      return;
    }
    const bad: string[] = [];
    for (const x of items)
      await decide(x).catch(e => bad.push(`${nameOf(x.r)}: ${toApiError(e).message}`));
    onDone(
      `${kind === 'approve' ? 'Approved' : 'Rejected'} ${items.length - bad.length} of ${items.length} campaigns.` +
        (bad.length ? ` Not done: ${bad.join(' · ')}` : ''),
      !bad.length
    );
  }
  return (
    <Dialog open onOpenChange={o => !o && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {kind === 'reject' ? 'Reject' : 'Approve'}{' '}
            {many ? `${fmtNumber(items.length)} campaigns` : nameOf(r)}
          </DialogTitle>
          <DialogDescription>
            {many
              ? kind === 'reject'
                ? 'Every contact in each of them is rejected; nothing is sent.'
                : `The ticked contacts of each are approved${parts ? `; in ${fmtNumber(parts)} campaign(s) the un-ticked contacts are REJECTED` : ''}.`
              : kind === 'reject'
                ? 'The whole campaign is turned down; nothing is sent.'
                : except.length
                  ? `Approve ${fmtNumber(Math.max(r.spocCount, total) - except.length)} contact(s) and REJECT the other ${fmtNumber(except.length)}.`
                  : `Approve all ${fmtNumber(Math.max(r.spocCount, total))} contact(s) at level ${r.level}.`}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          rows={3}
          maxLength={500}
          placeholder={
            kind === 'reject'
              ? `Reason for rejecting ${many ? 'all picked campaigns' : 'the whole campaign'} (required)`
              : 'Comment (required)'
          }
          value={note}
          onChange={e => setNote(e.target.value)}
        />
        {err && <p className="text-sm text-destructive">{err}</p>}
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={kind === 'reject' ? 'destructive' : 'default'}
            disabled={busy}
            onClick={go}
          >
            {kind === 'reject' ? '✘ Reject' : '✔ Approve'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** G6 — CASPA 📜 My WhatsApp campaigns (wxCampHistOverlay): scheduled campaigns I created and their approval stage */
export function WaMyCampaignsDialog({ onClose }: { onClose: () => void }) {
  const list = useQuery({
    queryKey: ['wa-campaigns', 'list', 'created', 'any'],
    queryFn: () => waCampaignsApi.list({ view: 'created', status: 'any' }),
  });
  const rows = list.data ?? [];
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}>
        <DialogHeader>
          <DialogTitle>📜 My WhatsApp campaigns</DialogTitle>
          <DialogDescription>
            {list.data
              ? `${rows.length} scheduled campaign${rows.length === 1 ? '' : 's'} you created (newest first; latest 500)`
              : 'Scheduled campaigns you created and where they are in approval'}
          </DialogDescription>
        </DialogHeader>
        {list.isError && <p className="text-destructive">{toApiError(list.error).message}</p>}
        <div className="crm-box crm-scroll max-h-[65vh] text-xs">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>#</th>
                <th>Campaign</th>
                <th>Message</th>
                <th>Scheduled</th>
                <th>SPOCs</th>
                <th>Level 1</th>
                <th>Level 2</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(list.isLoading || !rows.length) && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-muted-foreground">
                    {list.isLoading
                      ? 'Loading your campaigns…'
                      : 'No scheduled WhatsApp campaign yet. Create one in WA Create Campaign.'}
                  </td>
                </tr>
              )}
              {rows.map((r, i) => {
                const ok = r.recipients.filter(x => x.status === 'approved').length;
                const no = r.recipients.filter(x => x.status === 'rejected').length;
                return (
                  <tr key={r.id}>
                    <td>{i + 1}</td>
                    <td>
                      <b title={r.campaignName}>{r.campaignNo ?? r.campaignName}</b>
                      <KindBadges r={r} />
                      <div className="text-[10px] text-muted-foreground">
                        created {fmtDateTime(r.createdAt)}
                      </div>
                    </td>
                    <td>{r.message || '-'}</td>
                    <td className="whitespace-nowrap">
                      {fmtDateTime(r.scheduledAt)}
                      {r.sentAt && (
                        <div className="text-[10px] text-muted-foreground">
                          sent {fmtDateTime(r.sentAt)}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {fmtNumber(r.recipients.length)}
                      {(ok > 0 || no > 0) && (
                        <div className="text-[10px] text-muted-foreground">
                          {ok ? `${ok} approved` : ''}
                          {ok && no ? ' · ' : ''}
                          {no ? `${no} rejected` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <LevelCell n={1} r={r} />
                    </td>
                    <td>
                      <LevelCell n={2} r={r} />
                    </td>
                    <td>
                      <StBadge s={r.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
