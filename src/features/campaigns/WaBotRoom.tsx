// File: WaBotRoom.tsx
// Path: src/features/campaigns/WaBotRoom.tsx
//
// G10 — CASPA's 🤖 Bot Room in the team screen (view_spoc_csr_dashboard.php botroomLoad / botroomRender, personal
// version of 11 Dec 2026; GET /wa-campaigns/botroom): "what your WhatsApp team did for you". Today's counters, one card
// per robot (its state, a number and a line, all from the person's own WhatsApp work), and a click on a robot shows
// what it did for you in the last 7 days — and it speaks its line, as in CASPA (🔇 turns the voice off).
// "Replies to answer" opens those replies (RepliesInbox), "Campaigns waiting approval" opens WhatsApp Approvals.
// Refreshes every 30 s while open (CASPA). Robots whose work is not in sift yet say so ("Not connected").

'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { RepliesInbox } from '@/features/replies/RepliesInbox';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaBotState } from '@/types/whatsapp';

// CASPA BOTROOM_TEAM: key, name, where it works, icon (Coach — the company's learning — is admin-only in CASPA)
const TEAM: [string, string, string, string][] = [
  ['creator', 'Creator', 'Content Studio', '✍️'],
  ['critic', 'Critic', 'Quality Inspection Lab', '🧐'],
  ['courier', 'Courier', 'Dispatch Centre', '📦'],
  ['emovur', 'Emovur', 'Vendor · API', '🟢'],
  ['payperwa', 'PayPerWA', 'Vendor · Portal', '🟣'],
  ['smartping', 'SmartPing', 'Vendor · Portal', '🔵'],
  ['runner', 'Portal Runner', 'Delivery Desk', '🚪'],
  ['outreach', 'Outreach', 'Campaign Dispatch', '📣'],
  ['replies', 'Replies', 'Communication Centre', '💬'],
  ['retry', 'Retry', 'Recovery Workshop', '🔁'],
  ['followup', 'Follow-up', 'Reminder Station', '👋'],
  ['watcher', 'Watcher', 'Security Centre', '🚨'],
  ['radar', 'Radar', 'Intelligence Centre', '📡'],
];
const STATE: Record<WaBotState, [string, string]> = {
  working: ['Working', 'bg-emerald-500'],
  waiting: ['Waiting', 'bg-amber-500'],
  alarm: ['Problem', 'bg-red-500'],
  idle: ['Standing by', 'bg-slate-400'],
  off: ['Not connected', 'bg-slate-200'],
};

/** CASPA's robots talk: read the line aloud (the browser's own voice), a little higher per robot so they sound apart */
function say(text: string, i: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!text) return;
  const u = new SpeechSynthesisUtterance(
    text
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/\(s\)/g, 's')
      .replace(/[·—]/g, ',')
  );
  u.pitch = 1.05 + (i % 5) * 0.08;
  u.rate = 0.96;
  speechSynthesis.speak(u);
}

export function WaBotRoomPane({ onWaiting }: { onWaiting?: () => void }) {
  const { user } = useAuth();
  const [replies, setReplies] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [voice, setVoice] = useState(true);
  const q = useQuery({
    queryKey: ['wa-campaigns', 'botroom'],
    queryFn: () => waCampaignsApi.botroom(),
    refetchInterval: 30_000,
  });
  useEffect(() => () => say('', 0), []); // stop talking when the tab closes
  const d = q.data;
  const c = d?.counters;
  const pick = (k: string, i: number) => {
    const next = sel === k ? null : k;
    setSel(next);
    if (voice) say(next && d ? (d.bots[k]?.say ?? '') : '', i);
  };
  const feed = sel && d ? d.feed.filter(f => f.bot === sel).slice(0, 14) : [];
  const selName = TEAM.find(t => t[0] === sel)?.[1] ?? '';

  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-linear-to-r from-emerald-500/10 via-sky-500/10 to-rose-500/10 p-4">
        <div className="flex items-start gap-2">
          <div>
            <b className="text-base">🤖 Bot Room — what your WhatsApp team did for you</b>
            <p className="mt-0.5 text-muted-foreground">
              Only your own work: your messages, your replies, your campaigns. Click any robot to
              hear from them.
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            title={voice ? 'Turn the robots’ voice off' : 'Turn the robots’ voice on'}
            onClick={() => {
              setVoice(v => !v);
              say('', 0);
            }}
          >
            {voice ? '🔊' : '🔇'}
          </Button>
        </div>
        {c && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(
              [
                [c.sentToday, 'You sent today', ''],
                [c.deliveredToday, 'Delivered', ''],
                [c.readToday, 'Read', ''],
                [c.repliedToday, 'Replied', 'text-emerald-700 dark:text-emerald-400'],
                [c.failedToday, 'Failed', c.failedToday ? 'text-destructive' : ''],
                [
                  c.repliesToAnswer,
                  'Replies to answer',
                  c.repliesToAnswer ? 'text-amber-600' : '',
                  () => setReplies(true),
                ],
                [
                  c.campWaiting,
                  'Campaigns waiting approval',
                  c.campWaiting ? 'text-amber-600' : '',
                  onWaiting,
                ],
              ] as [number, string, string, (() => void)?][]
            ).map(([n, l, cls, open]) => {
              const Tag = open ? 'button' : 'span';
              return (
                <Tag
                  key={l}
                  {...(open && { type: 'button' as const, onClick: open, title: 'Open the list' })}
                  className={cn(
                    'rounded-lg border bg-background px-3 py-1.5 text-muted-foreground',
                    open && 'hover:border-foreground/40 hover:underline'
                  )}
                >
                  <b className={`mr-1 text-[15px] text-foreground ${cls}`}>{n}</b>
                  {l}
                </Tag>
              );
            })}
          </div>
        )}
      </div>
      {q.isError && !d && (
        <p className="text-destructive">
          The Bot Room could not load just now — it tries again in 30 seconds. (
          {toApiError(q.error).message})
        </p>
      )}
      {q.isLoading && <p className="text-muted-foreground">Loading…</p>}
      {d && (
        <div className="flex flex-wrap justify-between gap-y-2">
          {TEAM.map(([k, name, place, icon], i) => {
            const b = d.bots[k];
            if (!b) return null;
            const [label, dot] = STATE[b.state];
            return (
              <button
                key={k}
                type="button"
                aria-pressed={sel === k}
                title={`${place} · ${label} · ${b.metric}`}
                onClick={() => pick(k, i)}
                className={cn(
                  'flex min-w-24 flex-1 flex-col items-center gap-1 rounded-xl border border-transparent p-2 hover:bg-muted',
                  sel === k && 'border-border bg-muted',
                  b.state === 'off' && 'opacity-60'
                )}
              >
                <span className="text-4xl" aria-hidden>
                  {icon}
                </span>
                <span className="font-semibold">{name}</span>
                <span className={cn('size-2.5 rounded-full', dot)} />
                <span className="text-[10px] text-muted-foreground">{label}</span>
              </button>
            );
          })}
        </div>
      )}
      {d && !sel && (
        <p className="py-2 text-center text-[13px] text-muted-foreground">
          👆 Click a robot to see what it did for you in the last 7 days.
        </p>
      )}
      {d && sel && (
        <div className="rounded-xl border p-3">
          <div className="mb-1 rounded-lg bg-muted/50 px-3 py-2">
            <b>{selName}:</b> “{d.bots[sel]?.say}”
            <div className="mt-0.5 text-muted-foreground">
              {[d.bots[sel]?.metric, d.bots[sel]?.last].filter(Boolean).join(' · ')}
            </div>
          </div>
          <h4 className="mb-1 font-semibold">What {selName} did for you — last 7 days</h4>
          {!feed.length && (
            <p className="text-muted-foreground">Nothing for you in the last 7 days.</p>
          )}
          <ul className="space-y-0.5">
            {feed.map((f, i) => (
              <li
                key={i}
                className={
                  f.status === 'bad'
                    ? 'text-destructive'
                    : f.status === 'wait'
                      ? 'text-amber-700'
                      : ''
                }
              >
                {f.icon} {f.text}{' '}
                <span className="text-[10px] text-muted-foreground">{fmtDateTime(f.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {replies && (
        <Dialog open onOpenChange={o => !o && setReplies(false)}>
          <DialogContent className={cn(FULLSCREEN_DIALOG, 'gap-3 p-4')}>
            <DialogHeader>
              <DialogTitle>💬 Replies to answer</DialogTitle>
              <DialogDescription>
                WhatsApp replies of the last 7 days on your SPOCs or your campaigns that can still
                be answered (24 hours after their last message)
              </DialogDescription>
            </DialogHeader>
            <RepliesInbox
              titled={false}
              start={{ status: 'answerable', channel: 'WHATSAPP', days: 7, userId: user?.id }}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
