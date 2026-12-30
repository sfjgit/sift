// File: ApprovalsBoard.tsx
// Path: src/features/campaigns/ApprovalsBoard.tsx
//
// CASPA's ✅ Campaign Approvals pop-up (apprOverlay): one bar (Waiting for me / Created by me / All · segment tabs ·
// Total / Filtered · status · send dates) and ONE table, a row per SPOC, with the campaign and its four levels
// joined over those rows and "Your decision" at the end.
// One component: the /campaign-approvals page and the dashboard's full-screen pop-up both render it.
//
//   L1 the creator's approver → L2 the sales people of each SPOC's client (their own clients only) →
//   L3 the service line's approver → L4 the final approver. Un-ticked SPOCs are rejected. Level 3 / 4 may restore
//   SPOCs rejected earlier. Only SPOCs every level approved are handed to the sender.
// sift's own additions: 🚨 emergency approval (super admin), a new send time when it was approved too late.

'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RefreshCw, Settings2 } from 'lucide-react';
import { CONTROL, SegSwitch } from '@/components/caspa/kit';
import { PageTitle } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { usePermissions } from '@/features/auth/usePermissions';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import type { OpenHistory } from '@/features/leads/LeadBits';
import { campaignApprovalsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { useUrlState } from '@/lib/nav/url-state';
import { cn } from '@/lib/utils';
import type { ApprovalLevel, ApprovalRecipient, ApprovalRow } from '@/types/campaignApprovals';
import { ApprovalRulesDialog } from './ApprovalRules';
import { MailContentDialog } from './TemplatePreview';
import { WaPager } from './WhatsAppHub';

const DEFAULTS = { view: 'mine', status: 'pending', from: '', to: '', sl: '', bu: '', seg: '' };
const VIEWS: [string, string][] = [
  ['mine', 'Waiting for me'],
  ['created', 'Created by me'],
  ['all', 'All'],
];
const SEGS: [string, string][] = [
  ['', 'All'],
  ['it', 'IT'],
  ['nonit', 'Non-IT'],
  ['itexp', 'IT-Expenses'],
  ['impl', 'Implementor'],
  ['donor', 'Donor'],
];
/** campaigns a page: up to 50 SPOCs each, so a page stays quick to draw */
const PER_PAGE = 15;
const COLS = 21;

const BADGE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
  emergency: 'bg-rose-600 text-white',
  passed: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
};
/** the kit's control, as wide as its content */
const BAR = cn(CONTROL, 'w-auto');
const SUB = 'text-[11px] text-muted-foreground';
const GOOD = 'text-emerald-700 dark:text-emerald-400';
const BAD = 'text-red-700 dark:text-red-400';
const NOTE =
  'rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200';
const LINK = 'text-left font-medium text-primary hover:underline';

const ist = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';
const shortDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const spocState = (s: string) =>
  s.startsWith('pending_approval') ? `waiting for level ${s.slice(-1)}` : s;

function Badge({ s }: { s: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-full px-2 py-px text-[11px] font-bold whitespace-nowrap capitalize',
        BADGE[s] ?? 'bg-muted text-muted-foreground'
      )}
    >
      {s || '-'}
    </span>
  );
}

function Mark({ a }: { a: string }) {
  if (a === 'rejected') return <span className={BAD}>✘</span>;
  return (
    <span className={GOOD} title={a}>
      {a === 'restored' ? '↺' : '✔'}
    </span>
  );
}

/** one level of the campaign: who, where it stands, and every comment written there */
function Level({ r, l }: { r: ApprovalRow; l: ApprovalLevel }) {
  const notes = r.comments.filter(c => c.level === l.n);
  const sales = l.n === 2 && !r.businessUnit;
  const who = sales ? (l.user ? `Sales: ${l.user}` : 'Sales person(s)') : l.user || '-';
  return (
    <div className="sticky top-10 w-40 space-y-1">
      {l.status === 'skipped' ? (
        <span className="text-muted-foreground">— not needed —</span>
      ) : (
        <>
          <div>{who}</div>
          <Badge s={l.status || 'waiting'} />
          {l.at && <div className={SUB}>{ist(l.at)}</div>}
        </>
      )}
      {notes.map((c, i) => (
        <div key={i} className={SUB}>
          <Mark a={c.action} /> <b>{c.user}</b> · {fmtNumber(c.spocCount)} SPOC(s) {c.action} ·{' '}
          {ist(c.at)}
          <br />“{c.comment}”
        </div>
      ))}
      {!notes.length && l.note && <div className={SUB}>“{l.note}”</div>}
    </div>
  );
}

function CommentField({
  tone,
  label,
  need,
  value,
  onChange,
  placeholder,
  missing,
}: {
  tone: 'ok' | 'no' | 'rs';
  label: string;
  need: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  missing: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span
        className={cn(
          'flex flex-wrap items-center gap-1.5 text-xs font-bold',
          tone === 'ok' && GOOD,
          tone === 'no' && BAD,
          tone === 'rs' && 'text-orange-700 dark:text-orange-400'
        )}
      >
        {label}
        <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
          {need}
        </span>
      </span>
      <Textarea
        rows={3}
        maxLength={1000}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={missing}
        className={cn(
          'min-h-16 border-l-[5px] text-xs',
          tone === 'ok' && 'border-l-emerald-600',
          tone === 'no' && 'border-l-red-600',
          tone === 'rs' && 'border-l-orange-600'
        )}
      />
    </label>
  );
}

/** the rows of one campaign, with its ticks and comments */
function CampaignRows({
  r,
  n,
  seg,
  status,
  onDone,
  onMail,
  onHistory,
}: {
  r: ApprovalRow;
  n: number;
  seg: string;
  status: string;
  onDone: () => void;
  onMail: (m: { campaignId: string; spocId: string }) => void;
  onHistory: OpenHistory;
}) {
  const { isSuperAdmin } = usePermissions();
  const tickable = useMemo(
    () => r.recipients.filter(x => x.canTick).map(x => x.spocId),
    [r.recipients]
  );
  const [off, setOff] = useState<Set<string>>(new Set());
  const [restore, setRestore] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [restoreNote, setRestoreNote] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const list = seg ? r.recipients.filter(x => x.segments.includes(seg)) : r.recipients;
  const hidden = r.recipients.length - list.length;
  const rec: (ApprovalRecipient | null)[] = list.length ? list : [null];
  const span = rec.length;
  const canRestore = r.recipients.some(x => x.canRestore);
  const flip = (set: Set<string>, id: string) => {
    const s = new Set(set);
    if (!s.delete(id)) s.add(id);
    return s;
  };

  const run = async (act: 'approve' | 'reject' | 'restore') => {
    const spocIds = tickable.filter(id => !off.has(id));
    const need: string[] = [];
    if (act === 'approve') {
      if (spocIds.length && !note.trim()) need.push('ok');
      if ((off.size || (!spocIds.length && !restore.size)) && !rejectNote.trim()) need.push('no');
    }
    if (act === 'reject' && !rejectNote.trim()) need.push('no');
    if (act !== 'reject' && restore.size && !restoreNote.trim()) need.push('rs');
    setMissing(need);
    if (need.length) {
      toast.error('Write the comment that is marked');
      return;
    }
    setBusy(true);
    try {
      if (act === 'approve')
        await campaignApprovalsApi.approve(r.id, {
          spocIds,
          note,
          rejectNote,
          restoreIds: [...restore],
          restoreNote,
        });
      else if (act === 'reject') await campaignApprovalsApi.reject(r.id, { rejectNote });
      // only the ticked ones come back; SPOCs still waiting are not touched
      else await campaignApprovalsApi.restore(r.id, { restoreIds: [...restore], restoreNote });
      toast.success(
        act === 'approve'
          ? 'Approved, passed to the next level'
          : act === 'reject'
            ? 'Rejected'
            : 'Restored'
      );
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const restoreField = (
    <CommentField
      tone="rs"
      label="↺ Restore comment"
      need="Required if you tick Restore"
      value={restoreNote}
      onChange={setRestoreNote}
      placeholder="Why is the designation valid - why are these SPOCs approved again?"
      missing={missing.includes('rs')}
    />
  );
  const waitsFor = r.levels.find(l => l.n === r.stage);

  let action: ReactNode = null;
  if (r.myTurn && hidden > 0)
    action = (
      <div className={cn(NOTE, 'w-52')}>
        {fmtNumber(hidden)} SPOC(s) are hidden by this tab. Switch to <b>All</b> to approve or
        reject this campaign.
      </div>
    );
  else if (r.myTurn && status === 'restored')
    action = (
      <div className={cn(NOTE, 'w-52')}>
        Restored view - to approve / reject this campaign switch the status to <b>Pending</b>.
      </div>
    );
  else if (r.myTurn && status === 'rejected')
    action = canRestore ? (
      <div className="w-72 space-y-2.5 rounded-xl border bg-card p-3">
        <div className="text-[13px] font-bold">Restore rejected SPOCs</div>
        <p className={SUB}>
          Tick <b>Restore</b> on the SPOCs whose designation is valid. They move on as approved at
          your level; the pending SPOCs are not touched.
        </p>
        {restoreField}
        <Button
          size="sm"
          className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
          disabled={busy || !restore.size}
          onClick={() => void run('restore')}
        >
          ↺ Restore ticked SPOCs
        </Button>
      </div>
    ) : (
      <div className={cn(NOTE, 'w-52')}>Nothing to restore here.</div>
    );
  else if (r.myTurn)
    action = (
      <div className="w-72 space-y-2.5 rounded-xl border bg-card p-3">
        <div className="flex items-center justify-between gap-2 text-[13px] font-bold">
          Your decision
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Level {r.actLevel}
            {r.actLevel === 2 && !r.businessUnit && ' · your clients only'}
            {r.actLevel > r.stage && ' · already approved before you'}
          </span>
        </div>
        <CommentField
          tone="ok"
          label="✔ Approve comment"
          need="Required"
          value={note}
          onChange={setNote}
          placeholder="Why are the ticked SPOCs approved?"
          missing={missing.includes('ok')}
        />
        <CommentField
          tone="no"
          label="✘ Reject comment"
          need="Required if any SPOC is un-ticked, or to Reject"
          value={rejectNote}
          onChange={setRejectNote}
          placeholder="Why are the un-ticked SPOCs rejected?"
          missing={missing.includes('no')}
        />
        {canRestore && restoreField}
        <p className={SUB}>
          {fmtNumber(tickable.length - off.size)} ticked, {fmtNumber(off.size)} un-ticked. Comments
          are saved on each SPOC and shown to the next levels.
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={busy || (off.size === tickable.length && !restore.size)}
            onClick={() => void run('approve')}
          >
            ✔ Approve
          </Button>
          <Button
            size="sm"
            className="flex-1 bg-red-600 text-white hover:bg-red-700"
            disabled={busy}
            onClick={() => void run('reject')}
          >
            ✘{' '}
            {r.actLevel === 2 && !r.businessUnit
              ? 'Reject mine'
              : r.actLevel > r.stage
                ? 'Reject these'
                : 'Reject'}
          </Button>
        </div>
      </div>
    );
  else if (r.l2DoneByMe)
    action = (
      <div className="w-52 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        ✔ <b>Your SPOCs are done - saved.</b>
        <br />
        Other sales people are still deciding theirs.
      </div>
    );
  else if (r.status === 'pending' && r.stage && !r.imported)
    action = (
      <div className={cn(NOTE, 'w-52')}>
        ⏳ Waiting for{' '}
        <b>
          {waitsFor?.user ||
            (r.stage === 2 && !r.businessUnit ? 'the sales person(s)' : 'the approver')}
        </b>
        <br />
        at level {r.stage} - only they can approve / reject
      </div>
    );
  else if (r.imported) action = <span className={SUB}>handled in CASPA</span>;

  return rec.map((x, k) => (
    <tr
      key={x?.spocId ?? 'none'}
      className={k === 0 ? '[&>td]:border-t-2 [&>td]:border-t-border' : undefined}
    >
      {k === 0 && (
        <>
          <td rowSpan={span}>{n}</td>
          <td rowSpan={span}>
            <div className="sticky top-10 w-52 space-y-1">
              <b className="break-words" title={r.title}>
                {r.name}
              </b>
              {hidden > 0 && (
                <div className={cn('text-[11px]', BAD)}>
                  ⚠ {fmtNumber(hidden)} SPOC(s) hidden by this tab
                </div>
              )}
              <div className={SUB}>
                {r.recipientsTotal !== r.recipients.length
                  ? `${fmtNumber(r.recipients.length)} of ${fmtNumber(r.recipientsTotal)} SPOC(s)${r.salesOnly ? ' · your clients only' : ''}`
                  : `${fmtNumber(r.recipientsTotal)} SPOC(s)`}{' '}
                · created {ist(r.submittedAt)}
              </div>
              {(r.businessUnit || r.oneLevel) && (
                <div className={SUB}>
                  {r.businessUnit && `${r.businessUnit} approval chain`}
                  {r.businessUnit && r.oneLevel && ' · '}
                  {r.oneLevel && 'Auto-Campaign, 1 level'}
                </div>
              )}
              {r.myTurn && tickable.length > 1 && status !== 'rejected' && !hidden && (
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={!off.size}
                    onChange={e => setOff(e.target.checked ? new Set() : new Set(tickable))}
                  />
                  select all
                </label>
              )}
            </div>
          </td>
          <td rowSpan={span}>{r.serviceLine || r.category || '-'}</td>
          <td rowSpan={span} className="whitespace-nowrap">
            {ist(r.sendAt)}
          </td>
          <td rowSpan={span}>
            <div className="max-w-44 break-words">{r.sender ?? '-'}</div>
          </td>
          <td rowSpan={span}>{r.createdBy}</td>
        </>
      )}
      {x ? (
        <>
          <td className="text-center">
            {x.canTick && status !== 'rejected' ? (
              <input
                type="checkbox"
                aria-label={`Approve ${x.name}`}
                disabled={hidden > 0}
                checked={!off.has(x.spocId)}
                onChange={() => setOff(s => flip(s, x.spocId))}
              />
            ) : x.approvalStatus === 'rejected' ? (
              <Mark a="rejected" />
            ) : x.approvalStatus === 'approved' ? (
              <Mark a="approved" />
            ) : null}
            {x.canRestore && (
              <label
                className="mt-1 flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800 dark:bg-orange-500/20 dark:text-orange-300"
                title="Rejected at an earlier level - tick to approve it again (restore comment required)"
              >
                <input
                  type="checkbox"
                  checked={restore.has(x.spocId)}
                  onChange={() => setRestore(s => flip(s, x.spocId))}
                />
                Restore
              </label>
            )}
            {x.history.some(h => h.action === 'restored') && (
              <div className={SUB} title="Rejected earlier, approved again at level 3 / 4">
                ↺ restored
              </div>
            )}
          </td>
          <td>
            <button
              type="button"
              className={cn(LINK, 'max-w-56')}
              title="Client & SPOC history"
              onClick={() => onHistory({ kind: 'client', id: x.clientId, name: x.client })}
            >
              {x.client || '-'}
            </button>
          </td>
          <td>{x.clientCategory || '-'}</td>
          <td>{x.assignedSales || '—'}</td>
          <td>
            <button
              type="button"
              className={LINK}
              title="Everything that happened with this SPOC"
              onClick={() => onHistory({ kind: 'spoc', id: x.spocId, name: x.name })}
            >
              {x.name || '-'}
            </button>
            {!r.salesOnly && x.l2By && (
              <div className={cn('text-[11px]', GOOD)}>Sales: {x.l2By}</div>
            )}
            {!r.salesOnly && x.l2Wait && (
              <div className="text-[11px] text-amber-800 dark:text-amber-300">
                Waiting for sales: {x.l2Wait}
              </div>
            )}
          </td>
          <td>
            <div className="max-w-56">{x.designation || '-'}</div>
          </td>
          <td>
            <div className="max-w-52 break-words">{x.email || '-'}</div>
          </td>
          <td>
            <div className="w-44">
              {r.templateType || '-'}
              {x.approvalStatus && (
                <div className={SUB}>approval: {spocState(x.approvalStatus)}</div>
              )}
              {r.templateName && <div className={SUB}>{r.templateName}</div>}
              {x.history.map((h, i) => (
                <div key={i} className={SUB}>
                  L{h.level} <Mark a={h.action} /> {h.user}: “{h.comment}”
                </div>
              ))}
            </div>
          </td>
          <td>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              title="First mail and follow-ups 1-5: subject and body"
              onClick={() => onMail({ campaignId: r.campaignId, spocId: x.spocId })}
            >
              👁 View mail
            </Button>
          </td>
        </>
      ) : (
        <td colSpan={9} className="text-muted-foreground">
          — no mail rows —
        </td>
      )}
      {k === 0 && (
        <>
          {r.levels.map(l => (
            <td key={l.n} rowSpan={span}>
              <Level r={r} l={l} />
            </td>
          ))}
          <td rowSpan={span}>
            <Badge s={r.status} />
            {!!r.stage && r.status === 'pending' && <div className={SUB}>at level {r.stage}</div>}
          </td>
          <td rowSpan={span}>
            <div className="sticky top-10 space-y-2">
              {action}
              {r.slot?.passed && <NewSendTime r={r} onDone={onDone} />}
              {isSuperAdmin && r.status === 'pending' && !r.imported && (
                <Emergency r={r} onDone={onDone} />
              )}
            </div>
          </td>
        </>
      )}
    </tr>
  ));
}

/** approved after its send time: a new weekday time for the mail still waiting */
function NewSendTime({ r, onDone }: { r: ApprovalRow; onDone: () => void }) {
  const [date, setDate] = useState(r.slot?.suggested?.date ?? '');
  const [time, setTime] = useState(r.slot?.suggested?.time ?? '');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await campaignApprovalsApi.reslot(r.id, { date, time });
      toast.success(`New send time: ${date} ${time}`);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={cn(NOTE, 'w-72 space-y-2')}>
      ⏰ Approved after its send time ({ist(r.slot?.at ?? null)}). The mail has not gone.
      {r.canReslot && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="New send date"
            className={CONTROL}
            value={date}
            onChange={e => setDate(e.target.value)}
          />
          <Input
            type="time"
            aria-label="New send time"
            className={CONTROL}
            value={time}
            onChange={e => setTime(e.target.value)}
          />
          <Button size="sm" disabled={busy || !date || !time} onClick={() => void go()}>
            Set
          </Button>
        </div>
      )}
    </div>
  );
}

/** CASPA's emergency approval: super admins only, with a comment naming who did not act */
function Emergency({ r, onDone }: { r: ApprovalRow; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await campaignApprovalsApi.emergency(r.id, { note });
      toast.success('Emergency approval done: every waiting SPOC is approved');
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <Button
        size="sm"
        variant="destructive"
        title="A super admin can approve every waiting SPOC at this level and the levels after it"
        onClick={() => setOpen(true)}
      >
        🚨 Emergency approve
      </Button>
    );
  return (
    <div className="w-72 space-y-2 rounded-xl border border-destructive/40 p-3">
      <Textarea
        autoFocus
        rows={2}
        className="text-xs"
        placeholder="Who did not approve, and why it cannot wait (required)"
        value={note}
        onChange={e => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          disabled={busy || note.trim().length < 5}
          onClick={() => void go()}
        >
          Approve all waiting
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function ApprovalsBoard() {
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
  const [mail, setMail] = useState<{ campaignId: string; spocId: string } | null>(null);
  const [hist, setHist] = useState<Parameters<OpenHistory>[0] | null>(null);
  const [page, setPage] = useState(1);
  const go = (patch: Partial<typeof DEFAULTS>) => {
    setPage(1);
    set(patch);
  };
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['campaign-approvals'] });
    void qc.invalidateQueries({ queryKey: ['campaign-approvals-count'] });
  };

  const all = d?.rows ?? [];
  const inTab = (r: ApprovalRow) =>
    f.seg ? r.recipients.filter(x => x.segments.includes(f.seg)).length : r.recipients.length;
  const shown = f.seg ? all.filter(r => inTab(r) > 0) : all;
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const at = Math.min(page, pages);
  const range =
    f.from || f.to
      ? ` sending ${f.from ? shortDay(f.from) : 'any day'} to ${f.to ? shortDay(f.to) : 'any later date'}`
      : '';
  const total = (n: number, l: string) => (
    <span className="text-[11px] tracking-wide text-muted-foreground uppercase">
      <b className="text-[15px] text-amber-600 tabular dark:text-amber-400">{fmtNumber(n)}</b> {l}
    </span>
  );

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <PageTitle>✅ Campaign Approvals</PageTitle>
          <p className="text-xs text-muted-foreground">
            {d ? `Signed in as ${d.me.name} · ${fmtNumber(all.length)} campaign(s)${range} · ` : ''}
            level 1 → level 2 (sales person) → level 3 → level 4 → approved / rejected
          </p>
        </div>
        {d?.me.admin && (
          <Button size="sm" variant="outline" onClick={() => setRules(true)}>
            <Settings2 /> Who approves
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-y py-2.5">
        <SegSwitch value={f.view} onChange={view => go({ view })} options={VIEWS} />
        {d?.me.segments && (
          <>
            <SegSwitch
              value={f.seg}
              onChange={seg => go({ seg })}
              options={SEGS}
              title="Split the SPOCs by client industry (this screen only)"
            />
            {total(
              all.reduce((a, r) => a + r.recipients.length, 0),
              'Total'
            )}
            {total(
              all.reduce((a, r) => a + inTab(r), 0),
              'Filtered'
            )}
          </>
        )}
        <select
          aria-label="Status"
          className={BAR}
          value={f.status}
          onChange={e => go({ status: e.target.value })}
        >
          <option value="any">Any status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          {d?.me.isL34 && (
            <option value="restored">Restored (rejected, then approved again)</option>
          )}
        </select>
        <label className="flex items-center gap-1.5 text-[13px] whitespace-nowrap">
          Send date from
          <input
            type="date"
            className={BAR}
            value={f.from}
            onChange={e => go({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-1.5 text-[13px] whitespace-nowrap">
          to
          <input
            type="date"
            className={BAR}
            value={f.to}
            onChange={e => go({ to: e.target.value })}
          />
        </label>
        <select
          aria-label="Business unit"
          className={BAR}
          value={f.bu}
          onChange={e => go({ bu: e.target.value })}
        >
          <option value="">All business units</option>
          <option value="B2G">B2G</option>
        </select>
        {(d?.me.isL4 || d?.me.admin) && (
          <select
            aria-label="Service line"
            className={BAR}
            value={f.sl}
            onChange={e => go({ sl: e.target.value })}
          >
            <option value="">All service lines</option>
            <option value="CSR">CSR</option>
            <option value="KaaS">KaaS</option>
            <option value="TaaS">TaaS</option>
          </select>
        )}
        <Button size="sm" variant="outline" onClick={() => go({ from: '', to: '' })}>
          All dates
        </Button>
        <Button size="sm" className="bg-blue-600 text-white hover:bg-blue-700" onClick={refresh}>
          <RefreshCw className={cn(q.isFetching && 'animate-spin')} /> Refresh
        </Button>
      </div>

      {!!d?.pendingDates.length && (
        <div className={cn(NOTE, 'flex flex-wrap items-center gap-1.5')}>
          <b className="mr-1">⏳ Waiting for you:</b>
          {d.pendingDates.map(x => {
            const on = f.from === x.date && f.to === x.date;
            return (
              <button
                key={x.date}
                type="button"
                aria-pressed={on}
                title={`${x.n} campaign(s) sending on ${shortDay(x.date)} wait for your approval`}
                onClick={() => go({ view: 'mine', status: 'pending', from: x.date, to: x.date })}
                className={cn(
                  'rounded-full border border-amber-500 px-2.5 py-0.5 font-bold',
                  on
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/20'
                )}
              >
                {shortDay(x.date)} <span className="ml-1 tabular">{x.n}</span>
              </button>
            );
          })}
        </div>
      )}

      {q.isError ? (
        <p className="py-8 text-center text-sm text-destructive">
          Could not load approvals: {(q.error as Error).message}
        </p>
      ) : !shown.length ? (
        <p className="py-10 text-center text-sm">
          {q.isLoading || q.isPlaceholderData
            ? 'Loading…'
            : f.seg && all.length
              ? 'No SPOCs in this tab for these filters.'
              : `Nothing here${range ? ` for${range.replace(' sending', '')}` : ''}.`}
        </p>
      ) : (
        <>
          <div className="crm-box crm-scroll max-h-[calc(100dvh-16rem)] min-h-80">
            <table className="crm-sheet" aria-colcount={COLS}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Campaign</th>
                  <th>Service line</th>
                  <th>Send at</th>
                  <th>Sender</th>
                  <th>Created by</th>
                  <th title="Tick the SPOCs to approve - unticked ones are rejected">✔</th>
                  <th>Client</th>
                  <th>Client category</th>
                  <th>Assigned Sales</th>
                  <th>SPOC</th>
                  <th>Designation</th>
                  <th>Email</th>
                  <th>Template type</th>
                  <th>Mail</th>
                  <th>Level 1</th>
                  <th>Level 2</th>
                  <th>Level 3</th>
                  <th>Level 4</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice((at - 1) * PER_PAGE, at * PER_PAGE).map((r, i) => (
                  <CampaignRows
                    key={`${r.id}|${r.stage}|${r.actLevel}|${r.status}|${f.status}`}
                    r={r}
                    n={(at - 1) * PER_PAGE + i + 1}
                    seg={f.seg}
                    status={f.status}
                    onDone={refresh}
                    onMail={setMail}
                    onHistory={setHist}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <WaPager
            page={at}
            more={at < pages}
            note={`Page ${at} of ${pages} · ${PER_PAGE} campaigns a page`}
            onPage={setPage}
          />
        </>
      )}

      {rules && <ApprovalRulesDialog onClose={() => setRules(false)} />}
      {mail && <MailContentDialog {...mail} onClose={() => setMail(null)} />}
      {hist?.kind === 'client' && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
      {hist?.kind === 'spoc' && (
        <SpocJourneyDialog spocId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
    </div>
  );
}
