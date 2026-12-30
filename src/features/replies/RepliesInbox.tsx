// File: RepliesInbox.tsx
// Path: src/features/replies/RepliesInbox.tsx
//
// One component for the /replies page and the pop-up behind the 🤖 Bot Room's "Replies to answer".
// 💬 Replies — CASPA's replies inbox (waInboxOv / waChatPop: reply_draft, reply_save, reply_send),
// for email and WhatsApp. One row per reply to our campaigns, for the person who owns the SPOC or
// created the campaign (super admin: everyone). Open a row: what we sent ↔ what they said, an AI
// draft, edit, save, send — or "answered elsewhere" / "nothing to answer". WhatsApp only allows a
// free-text answer within 24 hours of the contact's last message; the row says how long is left.
// "Send" queues the answer; n8n sends it and the status moves to Sent (or Failed, with the reason).

'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Mail,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Segmented } from '@/components/ui/segmented';
import { Pill, type Tone } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { Combobox } from '@/components/pickers/Combobox';
import { usePermissions } from '@/features/auth/usePermissions';
import { useAction } from '@/hooks/useResource';
import { repliesApi, usersApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import type { ReplyAnswerStatus, ReplyFilter, ReplyRow } from '@/types/replies';

const STATUS: Record<ReplyAnswerStatus, { label: string; tone: Tone }> = {
  OPEN: { label: 'To answer', tone: 'warning' },
  QUEUED: { label: 'Queued', tone: 'info' },
  SENT: { label: 'Sent', tone: 'success' },
  FAILED: { label: 'Not sent', tone: 'danger' },
  ANSWERED: { label: 'Answered elsewhere', tone: 'neutral' },
  NO_REPLY: { label: 'Nothing to answer', tone: 'neutral' },
};
const STAGE: Record<string, string> = {
  FRESH: 'First mail',
  FU1: 'Follow-up 1',
  FU2: 'Follow-up 2',
  FU3: 'Follow-up 3',
  FU4: 'Follow-up 4',
  FU5: 'Follow-up 5',
};

const left = (iso: string | null) => {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'closed';
  const h = Math.floor(ms / 3_600_000);
  return h >= 1
    ? `${h} h ${Math.floor((ms % 3_600_000) / 60_000)} m left`
    : `${Math.max(1, Math.floor(ms / 60_000))} m left`;
};
const plain = (html: string | null) =>
  (html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function Answer({ r }: { r: ReplyRow }) {
  const qc = useQueryClient();
  const [text, setText] = useState(r.answer?.draft ?? '');
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['replies'] });
    void qc.invalidateQueries({ queryKey: ['waiting'] });
    void qc.invalidateQueries({ queryKey: ['wa-campaigns', 'botroom'] });
  };
  const locked = r.status === 'QUEUED' || r.status === 'SENT';
  const closed = !!r.window && !r.window.open;

  const draft = useAction(() => repliesApi.aiDraft(r.eventId), {
    success: 'Draft written — check it before sending',
    onSuccess: d => {
      setText(d.draft);
      refresh();
    },
  });
  const save = useAction(() => repliesApi.saveDraft(r.eventId, text), {
    success: 'Draft saved',
    onSuccess: refresh,
  });
  const send = useAction(() => repliesApi.send(r.eventId, text.trim()), {
    success: 'Queued — it goes out with the next send run',
    onSuccess: refresh,
  });
  const mark = useAction(
    (act: 'answered' | 'no_reply' | 'reopen') => repliesApi.mark(r.eventId, act),
    { success: 'Updated', onSuccess: refresh }
  );

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {/* the conversation */}
      <div className="space-y-2">
        <div className="rounded border bg-surface p-2 text-[13px]">
          <p className="text-[11px] text-muted-foreground">
            We sent · {STAGE[r.sent.stage] ?? r.sent.stage} · {fmtDateTime(r.sent.at)}
            {r.sent.from ? ` · from ${r.sent.from}` : ''}
          </p>
          {r.sent.subject && <p className="font-medium">{r.sent.subject}</p>}
          <p className="max-h-40 overflow-auto whitespace-pre-wrap">
            {plain(r.sent.body) || (
              <span className="text-muted-foreground">The message we sent was not recorded.</span>
            )}
          </p>
        </div>
        <div className="rounded border-l-4 border-emerald-500 bg-emerald-50 p-2 text-[13px] dark:bg-emerald-950/30">
          <p className="text-[11px] text-muted-foreground">
            {r.spoc.name} replied · {fmtDateTime(r.at)}
            {r.from ? ` · ${r.from}` : ''}
          </p>
          {r.subject && <p className="font-medium">{r.subject}</p>}
          <p className="whitespace-pre-wrap">{r.text ?? '(no text)'}</p>
        </div>
        {r.answer?.sentText && locked && (
          <div className="rounded border-l-4 border-sky-500 bg-sky-50 p-2 text-[13px] dark:bg-sky-950/30">
            <p className="text-[11px] text-muted-foreground">
              Our answer · {STATUS[r.status].label}{' '}
              {r.answer.sentAt ? fmtDateTime(r.answer.sentAt) : fmtDateTime(r.answer.queuedAt)} · by{' '}
              {r.answer.handledBy?.name ?? '—'}
            </p>
            <p className="whitespace-pre-wrap">{r.answer.sentText}</p>
          </div>
        )}
        {r.status === 'FAILED' && r.answer?.error && (
          <p className="text-xs text-red-600">Not sent: {r.answer.error}</p>
        )}
      </div>

      {/* the answer */}
      <div className="space-y-2">
        {locked ? (
          <p className="text-sm text-muted-foreground">
            Answered from the CRM — nothing more to do here.
          </p>
        ) : (
          <>
            {closed && (
              <p className="rounded bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                WhatsApp’s 24-hour window closed {fmtDateTime(r.window!.closesAt)}. A free-text
                answer can only go after they message again — call them, or mark it below.
              </p>
            )}
            <Textarea
              value={text}
              onChange={e => setText(e.target.value)}
              rows={r.channel === 'WHATSAPP' ? 4 : 8}
              placeholder={
                r.channel === 'WHATSAPP' ? 'Your WhatsApp answer…' : 'Your email answer…'
              }
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => draft.mutate(undefined)}
                disabled={draft.isPending}
              >
                <Sparkles /> {draft.isPending ? 'Writing…' : 'AI draft'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => save.mutate(undefined)}
                disabled={!text.trim() || save.isPending}
              >
                Save draft
              </Button>
              <Button
                size="sm"
                onClick={() => send.mutate(undefined)}
                disabled={!text.trim() || closed || send.isPending}
              >
                <Send /> Send
              </Button>
              <span className="mx-1 h-5 w-px bg-border" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => mark.mutate('answered')}
                disabled={mark.isPending}
              >
                <Check /> Answered elsewhere
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => mark.mutate('no_reply')}
                disabled={mark.isPending}
              >
                <X /> Nothing to answer
              </Button>
              {(r.status === 'ANSWERED' || r.status === 'NO_REPLY') && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => mark.mutate('reopen')}
                  disabled={mark.isPending}
                >
                  <RotateCcw /> Reopen
                </Button>
              )}
            </div>
            {r.answer?.draftedAt && (
              <p className="text-[11px] text-muted-foreground">
                {r.answer.aiDrafted ? 'AI draft' : 'Draft'} saved {fmtDateTime(r.answer.draftedAt)}
                {r.answer.handledBy ? ` by ${r.answer.handledBy.name}` : ''}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export interface RepliesStart {
  status?: ReplyFilter;
  channel?: 'EMAIL' | 'WHATSAPP';
  days?: number;
  userId?: string;
}

export function RepliesInbox({
  start = {},
  titled = true,
}: {
  start?: RepliesStart;
  /** false in a pop-up, which has its own title */
  titled?: boolean;
}) {
  const { isSuperAdmin, can } = usePermissions();
  const canPickOwner = isSuperAdmin || can('clients.assign');
  const [status, setStatus] = useState<ReplyFilter>(start.status ?? 'open');
  const [channel, setChannel] = useState<'ALL' | 'EMAIL' | 'WHATSAPP'>(start.channel ?? 'ALL');
  const [days, setDays] = useState(start.days ?? 90);
  const [owner, setOwner] = useState<string | null>(start.userId ?? null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ['users', 'options', 'replies'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canPickOwner,
  });
  const params = useMemo(
    () => ({
      status,
      days,
      ...(channel !== 'ALL' && { channel }),
      ...(owner && { userId: owner }),
    }),
    [status, channel, days, owner]
  );
  const q = useQuery({
    queryKey: ['replies', params],
    queryFn: () => repliesApi.list(params),
    refetchInterval: 120_000,
  });
  const c = q.data?.counts;
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data?.rows ?? []).filter(
      r =>
        !s ||
        [r.spoc.name, r.client.name, r.text, r.campaign.name, r.spoc.phone, r.spoc.email].some(v =>
          v?.toLowerCase().includes(s)
        )
    );
  }, [q.data, search]);

  const FILTERS: { key: ReplyFilter; label: string; n?: number; hint: string }[] = [
    {
      key: 'answerable',
      label: 'Answer now',
      n: c?.answerable,
      hint: 'open, and (WhatsApp) still inside the 24-hour window',
    },
    { key: 'open', label: 'Open', n: c?.open, hint: 'nobody has answered yet' },
    { key: 'queued', label: 'Queued', n: c?.queued, hint: 'sent from here, waiting to go out' },
    {
      key: 'done',
      label: 'Done',
      n: c?.done,
      hint: 'sent, answered elsewhere, or nothing to answer',
    },
    { key: 'all', label: 'All', n: c?.all, hint: 'every reply in the period' },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          {titled && (
            <PageTitle hint="Replies to campaigns on SPOCs you own or campaigns you created. WhatsApp: a free-text answer only within 24 hours of their last message.">
              Replies
            </PageTitle>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Read what they said next to what we sent, draft with AI, answer — or mark it handled.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canPickOwner && (
            <Combobox
              value={owner}
              onChange={setOwner}
              options={[
                ...(isSuperAdmin ? [] : [{ value: 'all', label: 'My whole team' }]),
                ...(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) })),
              ]}
              placeholder={isSuperAdmin ? 'Everyone' : 'Mine'}
              clearable
              className="w-52"
            />
          )}
          <Segmented
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'EMAIL', label: '✉ Email' },
              { value: 'WHATSAPP', label: '💬 WhatsApp' },
            ]}
          />
          <Combobox
            value={String(days)}
            onChange={v => setDays(Number(v ?? 90))}
            options={[1, 7, 30, 90, 365].map(d => ({
              value: String(d),
              label: d === 1 ? 'Last 24 h' : `Last ${d} days`,
            }))}
            className="w-36"
          />
        </div>
      </div>

      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead>
            <tr>
              {FILTERS.map(f => (
                <th
                  key={f.key}
                  scope="col"
                  className="text-center whitespace-nowrap"
                  title={f.hint}
                >
                  {f.label}
                </th>
              ))}
              <th scope="col" className="text-center">
                ✉ Email
              </th>
              <th scope="col" className="text-center">
                💬 WhatsApp
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {FILTERS.map(f => (
                <td key={f.key} className="text-center">
                  <button
                    type="button"
                    onClick={() => setStatus(f.key)}
                    className={cn(
                      'rounded px-2 py-0.5 text-base font-semibold tabular-nums hover:bg-muted',
                      status === f.key && 'bg-primary text-primary-foreground hover:bg-primary'
                    )}
                  >
                    {f.n === undefined ? '…' : fmtNumber(f.n)}
                  </button>
                </td>
              ))}
              <td className="text-center tabular-nums">{c ? fmtNumber(c.email) : '…'}</td>
              <td className="text-center tabular-nums">{c ? fmtNumber(c.whatsapp) : '…'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2">
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search SPOC, client, text, campaign…"
          className="w-72"
        />
        <span className="text-[13px] text-muted-foreground">{fmtNumber(rows.length)} replies</span>
      </div>

      <div className="crm-box crm-scroll min-h-0 flex-1">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col" className="w-8" />
              <th scope="col">Received</th>
              <th scope="col">Channel</th>
              <th scope="col">SPOC</th>
              <th scope="col">Client</th>
              <th scope="col">Their reply</th>
              <th scope="col">Campaign</th>
              <th scope="col">SPOC by</th>
              <th scope="col">24 h window</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {!q.isLoading && !rows.length && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-muted-foreground">
                  Nothing here.
                </td>
              </tr>
            )}
            {rows.map(r => {
              const isOpen = open === r.eventId;
              return (
                <Fragment key={r.eventId}>
                  <tr
                    className={cn('cursor-pointer', isOpen && 'bg-muted/50')}
                    onClick={() => setOpen(isOpen ? null : r.eventId)}
                  >
                    <td className="text-muted-foreground">
                      {isOpen ? (
                        <ChevronDown className="size-4" />
                      ) : (
                        <ChevronRight className="size-4" />
                      )}
                    </td>
                    <td className="whitespace-nowrap">{fmtDateTime(r.at)}</td>
                    <td>
                      {r.channel === 'WHATSAPP' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <MessageCircle className="size-3.5" /> WhatsApp
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3.5" /> Email
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/spocs/${r.spoc.id}`}
                        className="font-medium hover:underline"
                        onClick={e => e.stopPropagation()}
                      >
                        {r.spoc.name}
                      </Link>
                      <div className="text-[11px] text-muted-foreground">
                        {r.channel === 'WHATSAPP' ? r.spoc.phone : r.spoc.email}
                      </div>
                    </td>
                    <td className="max-w-52 truncate" title={r.client.name}>
                      <Link
                        href={`/clients/${r.client.id}`}
                        className="hover:underline"
                        onClick={e => e.stopPropagation()}
                      >
                        {r.client.name}
                      </Link>
                    </td>
                    <td className="max-w-80 truncate" title={r.text ?? ''}>
                      {r.subject ? <b>{r.subject} · </b> : null}
                      {r.text ?? '—'}
                    </td>
                    <td className="max-w-52 truncate text-[12px]" title={r.campaign.name}>
                      {r.campaign.name}
                      <div className="text-[11px] text-muted-foreground">
                        {STAGE[r.sent.stage] ?? r.sent.stage}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{r.spoc.owner?.name ?? '—'}</td>
                    <td className="whitespace-nowrap text-[12px]">
                      {r.window ? (
                        r.window.open ? (
                          <span className="text-emerald-700">{left(r.window.closesAt)}</span>
                        ) : (
                          <span className="text-muted-foreground">closed</span>
                        )
                      ) : (
                        <span className="text-muted-foreground">n/a (email)</span>
                      )}
                    </td>
                    <td>
                      <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-muted/30">
                      <td />
                      <td colSpan={9} className="py-3">
                        <Answer key={r.eventId + r.status} r={r} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
