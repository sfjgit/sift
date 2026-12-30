// File: WaEmailReport.tsx
// Path: src/features/campaigns/WaEmailReport.tsx
//
// G9 — CASPA's 📧 Email → WhatsApp Report (view_spoc_csr_dashboard.php waemLoad / waemRender, ?api=wa_camp_approval
// act=waem → GET /wa-campaigns/waem): the WhatsApp campaigns made from e-mail campaigns when they were submitted for
// approval (waemBridge). Per campaign: the e-mail campaign, category, message, when, the one approval (Siva or
// Harshida — either may decide, here), contacts, how many of the e-mail's SPOCs had no mobile, and the results so far
// (sent / delivered / read / replied / not delivered; held = Meta's 131049 per-person marketing limit).
// Everyone sees the ones from the e-mails they sent; admins and the two approvers see all (latest 60).

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CONTROL, Field, SectionHead } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toApiError } from '@/lib/api/client';
import type { WaemRow } from '@/types/whatsapp';
import { waCampaignsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { StBadge } from './WaApprovals';
import { WaCards, WaListHead } from './WaCards';

const pct = (v: number, of: number) => (of ? `${Math.round((v * 100) / of)}%` : '-');
const istDay = (iso: string) =>
  new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 10);
const NONE = { q: '', tpl: '', status: '', from: '', to: '' };
type Res = 'delivered' | 'read' | 'replied' | 'failed';

export function WaEmailReportPane({
  onOpen,
}: {
  /** CASPA: a campaign or one of its numbers opens the WhatsApp Report on it */
  onOpen: (campaign: string, res?: Res) => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState(NONE);
  const set = (x: Partial<typeof NONE>) => setF(v => ({ ...v, ...x }));
  const [act, setAct] = useState<{ kind: 'approve' | 'reject'; r: WaemRow } | null>(null);
  const [msg, setMsg] = useState('');
  const rep = useQuery({
    queryKey: ['wa-campaigns', 'waem'],
    queryFn: () => waCampaignsApi.waem(),
  });
  const all = useMemo(() => rep.data?.rows ?? [], [rep.data]);
  const templates = [...new Set(all.map(r => r.message).filter(Boolean))].sort();
  const rows = all.filter(
    r =>
      (!f.q ||
        `${r.name} ${r.email?.name ?? ''} ${r.createdBy}`
          .toLowerCase()
          .includes(f.q.toLowerCase())) &&
      (!f.tpl || r.message === f.tpl) &&
      (!f.status || (f.status === 'sent' ? r.sent > 0 : r.status === f.status)) &&
      (!f.from || istDay(r.scheduledAt) >= f.from) &&
      (!f.to || istDay(r.scheduledAt) <= f.to)
  );
  const sum = (k: 'contacts' | 'sent' | 'delivered' | 'read' | 'replied' | 'failed') =>
    rows.reduce((t, r) => t + r[k], 0);
  const skipped = rows.reduce((t, r) => t + (r.skipped ?? 0), 0);
  // "sent" leaves the failed ones out; CASPA's Sent card is every message tried, as in the WhatsApp Report
  const tried = sum('sent') + sum('failed');
  const totals = {
    messages: tried,
    contacts: sum('contacts'),
    delivered: sum('delivered'),
    read: sum('read'),
    replied: sum('replied'),
    failed: sum('failed'),
    pending: Math.max(0, sum('sent') - sum('delivered')),
  };
  const num = (r: WaemRow, n: number, res?: Res, cls?: string) =>
    n ? (
      <button
        type="button"
        className={cn('font-semibold hover:underline', cls ?? 'text-blue-700 dark:text-blue-400')}
        title="Open these messages in the WhatsApp Report"
        onClick={() => onOpen(r.name, res)}
      >
        {fmtNumber(n)}
      </button>
    ) : (
      '0'
    );

  return (
    <div className="space-y-2.5">
      <SectionHead>
        📧 Email → WhatsApp{' '}
        <small className="text-[11px] font-normal tracking-normal normal-case">
          WhatsApp campaigns created automatically from email campaigns · one approval only:{' '}
          {rep.data?.approvers.join(' or ') || '…'}
        </small>
      </SectionHead>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
        <Field label="Campaign" className="min-w-60">
          <input
            type="search"
            className={CONTROL}
            placeholder="campaign or e-mail campaign name"
            value={f.q}
            onChange={e => set({ q: e.target.value })}
          />
        </Field>
        <Field label="Template" className="max-w-64">
          <select className={CONTROL} value={f.tpl} onChange={e => set({ tpl: e.target.value })}>
            <option value="">All templates</option>
            {templates.map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select
            className={CONTROL}
            value={f.status}
            onChange={e => set({ status: e.target.value })}
          >
            <option value="">All</option>
            <option value="pending">Pending approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="sent">Sent</option>
          </select>
        </Field>
        <Field label="From">
          <input
            type="date"
            className={CONTROL}
            value={f.from}
            onChange={e => set({ from: e.target.value })}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={CONTROL}
            value={f.to}
            onChange={e => set({ to: e.target.value })}
          />
        </Field>
        <Button
          variant="outline"
          className="h-9 rounded-full text-xs"
          disabled={!Object.values(f).some(Boolean)}
          onClick={() => setF(NONE)}
        >
          ↺ Reset
        </Button>
      </div>
      {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
      {rep.isError && <p className="text-destructive">{toApiError(rep.error).message}</p>}
      {rep.data && (
        <p>
          {fmtNumber(rows.length)} campaign{rows.length === 1 ? '' : 's'} ·{' '}
          {fmtNumber(totals.contacts + skipped)} people e-mailed ·{' '}
          <b>{fmtNumber(totals.contacts)}</b> with a valid mobile get the WhatsApp ·{' '}
          {fmtNumber(skipped)} without a mobile (e-mail only)
          {all.length >= 60 && ' · the latest 60 campaigns are listed'}
        </p>
      )}
      <WaCards t={rep.data ? totals : undefined} />
      <WaListHead
        title="Campaigns"
        hint="click a campaign, or a number, to see every contact, what they got and the result"
      />
      <div className="crm-box crm-scroll max-h-[60vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Campaign</th>
              <th>Template</th>
              <th>Scheduled</th>
              <th>Status</th>
              <th>Approval</th>
              <th className="text-right" title="People in the e-mail campaign">
                E-mails
              </th>
              <th
                className="text-right"
                title="Of them, with a valid personal mobile: these get the WhatsApp"
              >
                With mobile (WhatsApp)
              </th>
              <th className="text-right" title="No valid mobile: e-mail only">
                No mobile
              </th>
              <th className="text-right">Sent</th>
              <th className="text-right">Delivered</th>
              <th className="text-right">Read</th>
              <th className="text-right">Replied</th>
              <th className="text-right">Not delivered</th>
              <th className="text-right">Reply rate</th>
            </tr>
          </thead>
          <tbody>
            {(rep.isLoading || !rows.length) && (
              <tr>
                <td colSpan={14} className="py-6 text-center text-muted-foreground">
                  {rep.isLoading
                    ? 'Loading…'
                    : all.length
                      ? 'No campaign matches these filters.'
                      : 'No e-mail → WhatsApp campaigns of yours yet. When you submit an e-mail campaign, its WhatsApp campaign appears here.'}
                </td>
              </tr>
            )}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="min-w-56">
                  <button
                    type="button"
                    className="text-left font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    onClick={() => onOpen(r.name)}
                  >
                    {r.name}
                  </button>
                  <div className="text-[11px] text-muted-foreground">
                    {r.email ? (
                      <>
                        from e-mail{' '}
                        <Link
                          className="hover:underline"
                          href={`/campaigns/${r.email.id}`}
                          target="_blank"
                        >
                          {r.email.name}
                        </Link>
                      </>
                    ) : (
                      'the e-mail campaign no longer exists'
                    )}
                    {r.category && ` · ${r.category}`} · {r.createdBy}
                  </div>
                </td>
                <td className="min-w-40">
                  {r.message || <span className="text-muted-foreground">being written</span>}
                </td>
                <td className="whitespace-nowrap">{fmtDateTime(r.scheduledAt)}</td>
                <td>{r.sent > 0 ? <StBadge s="sent" /> : <StBadge s={r.status} />}</td>
                <td className="whitespace-nowrap">
                  {r.l2.status === 'approved'
                    ? `${r.l2.name} approved`
                    : r.status === 'rejected'
                      ? `${r.l2.name} rejected`
                      : `Waiting for ${r.l2.name}`}
                  {r.l2.at && (
                    <div className="text-[11px] text-muted-foreground">{fmtDateTime(r.l2.at)}</div>
                  )}
                  {r.l2.note && (
                    <div className="text-[11px] text-muted-foreground">“{r.l2.note}”</div>
                  )}
                  {r.canDecide && (
                    <div className="mt-1 flex gap-1">
                      <Button size="sm" onClick={() => setAct({ kind: 'approve', r })}>
                        ✔ Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setAct({ kind: 'reject', r })}
                      >
                        ✘ Reject
                      </Button>
                    </div>
                  )}
                </td>
                <td className="text-right">
                  {r.skipped === null ? '-' : fmtNumber(r.contacts + r.skipped)}
                </td>
                <td className="text-right">
                  <b>{fmtNumber(r.contacts)}</b>
                  {r.status === 'approved' && r.approved !== r.contacts && (
                    <div className="text-[11px] text-muted-foreground">
                      {fmtNumber(r.approved)} approved
                    </div>
                  )}
                </td>
                <td className="text-right">{r.skipped === null ? '-' : fmtNumber(r.skipped)}</td>
                <td className="text-right">{num(r, r.sent + r.failed)}</td>
                <td className="text-right">{num(r, r.delivered, 'delivered')}</td>
                <td className="text-right">{num(r, r.read, 'read')}</td>
                <td className="text-right">{num(r, r.replied, 'replied')}</td>
                <td className="text-right">
                  {num(r, r.failed, 'failed', 'text-red-700 dark:text-red-400')}
                  {r.held > 0 && (
                    <div
                      className="text-[11px] text-muted-foreground"
                      title="Held by Meta (131049): too many marketing messages to this person"
                    >
                      {fmtNumber(r.held)} Meta limit
                    </div>
                  )}
                </td>
                <td className="text-right">{pct(r.replied, r.delivered)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {act && (
        <WaemDecide
          act={act}
          onClose={() => setAct(null)}
          onDone={async text => {
            setMsg(text);
            setAct(null);
            await qc.invalidateQueries({ queryKey: ['wa-campaigns'] });
          }}
        />
      )}
    </div>
  );
}

/** one level, the whole campaign (CASPA: e-mail-born campaigns are approved or rejected as a whole); comment required */
function WaemDecide({
  act,
  onClose,
  onDone,
}: {
  act: { kind: 'approve' | 'reject'; r: WaemRow };
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { kind, r } = act;
  async function go() {
    if (!note.trim()) return setErr('A comment is required.');
    setBusy(true);
    try {
      if (kind === 'reject') {
        await waCampaignsApi.reject(r.id, note.trim());
        onDone('Rejected - nothing is sent.');
      } else {
        const d = await waCampaignsApi.approve(r.id, { note: note.trim() });
        onDone(`Approved - ${fmtNumber(d.released ?? 0)} contact(s) go at the scheduled time.`);
      }
    } catch (e) {
      setErr(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {kind === 'reject' ? 'Reject' : 'Approve'} the WhatsApp campaign of{' '}
            {r.email?.name ?? r.campaignNo}
          </DialogTitle>
          <DialogDescription>
            {kind === 'reject'
              ? 'Nothing of it is sent.'
              : `${fmtNumber(r.contacts)} contact(s) get “${r.message}” on ${fmtDateTime(r.scheduledAt)}.`}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          rows={3}
          maxLength={500}
          placeholder="Comment (required)"
          value={note}
          onChange={e => setNote(e.target.value)}
        />
        {err && <p className="text-sm text-destructive">{err}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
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
