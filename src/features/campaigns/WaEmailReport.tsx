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
import { StBadge } from './WaApprovals';

const pct = (v: number, of: number) => (of ? `${Math.round((v * 100) / of)}%` : '');

export function WaEmailReportPane() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [act, setAct] = useState<{ kind: 'approve' | 'reject'; r: WaemRow } | null>(null);
  const [msg, setMsg] = useState('');
  const rep = useQuery({
    queryKey: ['wa-campaigns', 'waem'],
    queryFn: () => waCampaignsApi.waem(),
  });
  const rows = useMemo(
    () =>
      (rep.data?.rows ?? []).filter(
        r =>
          (!status || r.status === status) &&
          (!q ||
            `${r.email?.name ?? ''} ${r.message} ${r.createdBy} ${r.category}`
              .toLowerCase()
              .includes(q.toLowerCase()))
      ),
    [rep.data, status, q]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          className="h-7 w-60 rounded border bg-background px-2"
          placeholder="E-mail campaign, message, sender…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <select
          className="h-7 rounded border bg-background px-2"
          value={status}
          onChange={e => setStatus(e.target.value)}
        >
          <option value="">Any status</option>
          <option value="pending">Waiting for approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <Button size="sm" variant="ghost" onClick={() => void rep.refetch()}>
          ↻ Refresh
        </Button>
        <span className="text-muted-foreground">
          WhatsApp campaigns made from e-mail campaigns when they went for approval · one approval:{' '}
          {rep.data?.approvers.join(' or ') || '…'}
        </span>
      </div>
      {msg && <p className="text-emerald-700">{msg}</p>}
      {rep.isError && <p className="text-destructive">{toApiError(rep.error).message}</p>}
      <div className="crm-box crm-scroll max-h-[60vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>#</th>
              <th>E-mail campaign</th>
              <th>Category</th>
              <th>WhatsApp message</th>
              <th>Scheduled</th>
              <th>Sent by</th>
              <th className="text-right">Contacts</th>
              <th
                className="text-right"
                title="SPOCs of the e-mail campaign without a valid mobile"
              >
                No mobile
              </th>
              <th>Approval</th>
              <th className="text-right">Sent</th>
              <th className="text-right">Delivered</th>
              <th className="text-right">Read</th>
              <th className="text-right">Replied</th>
              <th className="text-right">Not delivered</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(rep.isLoading || !rows.length) && (
              <tr>
                <td colSpan={15} className="py-6 text-center text-muted-foreground">
                  {rep.isLoading
                    ? 'Loading…'
                    : 'No WhatsApp campaign made from an e-mail campaign yet. One is made each time an e-mail campaign goes for approval.'}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td>
                <td>
                  {r.email ? (
                    <Link className="hover:underline" href={`/campaigns/${r.email.id}`}>
                      {r.email.name}
                    </Link>
                  ) : (
                    '-'
                  )}
                  <div className="text-[10px] text-muted-foreground">
                    WhatsApp {r.campaignNo ?? ''} · made {fmtDateTime(r.createdAt)}
                  </div>
                </td>
                <td>{r.category || '-'}</td>
                <td>{r.message || '-'}</td>
                <td className="whitespace-nowrap">
                  {fmtDateTime(r.scheduledAt)}
                  {r.sentAt && (
                    <div className="text-[10px] text-muted-foreground">
                      sent {fmtDateTime(r.sentAt)}
                    </div>
                  )}
                </td>
                <td>{r.createdBy}</td>
                <td className="text-right">
                  {fmtNumber(r.contacts)}
                  {r.status === 'approved' && r.approved !== r.contacts && (
                    <div className="text-[10px] text-muted-foreground">
                      {fmtNumber(r.approved)} approved
                    </div>
                  )}
                </td>
                <td className="text-right">{r.skipped === null ? '-' : fmtNumber(r.skipped)}</td>
                <td>
                  <StBadge s={r.status} />
                  <div className="text-[10px] text-muted-foreground">
                    {r.l2.name}
                    {r.l2.at ? ` · ${fmtDateTime(r.l2.at)}` : ''}
                  </div>
                  {r.l2.note && (
                    <div className="text-[10px] text-muted-foreground">“{r.l2.note}”</div>
                  )}
                </td>
                <td className="text-right">{fmtNumber(r.sent)}</td>
                <td className="text-right">
                  {fmtNumber(r.delivered)}{' '}
                  <span className="text-muted-foreground">{pct(r.delivered, r.sent)}</span>
                </td>
                <td className="text-right">
                  {fmtNumber(r.read)}{' '}
                  <span className="text-muted-foreground">{pct(r.read, r.delivered)}</span>
                </td>
                <td className="text-right text-emerald-700">{r.replied || ''}</td>
                <td className="text-right text-destructive">
                  {r.failed || ''}
                  {r.held > 0 && (
                    <div
                      className="text-[10px] text-muted-foreground"
                      title="Held by Meta (131049): too many marketing messages to this person"
                    >
                      {fmtNumber(r.held)} held
                    </div>
                  )}
                </td>
                <td>
                  {r.canDecide && (
                    <div className="flex gap-1">
                      <Button size="sm" onClick={() => setAct({ kind: 'approve', r })}>
                        ✔
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setAct({ kind: 'reject', r })}
                      >
                        ✘
                      </Button>
                    </div>
                  )}
                </td>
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
