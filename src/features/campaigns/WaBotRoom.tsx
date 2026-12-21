// File: WaBotRoom.tsx
// Path: src/features/campaigns/WaBotRoom.tsx
//
// G10 — CASPA's 🤖 Bot Room in the team screen (view_spoc_csr_dashboard.php botroomLoad / botroomRender, personal
// version of 11 Dec 2026; GET /wa-campaigns/botroom): "what your WhatsApp team did for you". Today's counters, one card
// per robot (its state, a number and a line, all from the person's own WhatsApp work), and a click on a robot shows
// what it did for you in the last 7 days — and it speaks its line, as in CASPA (🔇 turns the voice off).
// Refreshes every 30 s while open (CASPA). Robots whose work is not in sift yet say so ("Not connected").

'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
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

export function WaBotRoomPane() {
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
      <div className="flex flex-wrap items-center gap-2">
        <b>🤖 Bot Room — what your WhatsApp team did for you</b>
        <span className="text-muted-foreground">
          Only your own work: your messages, your replies, your campaigns. Click a robot to hear
          from it.
        </span>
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
      {q.isError && !d && (
        <p className="text-destructive">
          The Bot Room could not load just now — it tries again in 30 seconds. (
          {toApiError(q.error).message})
        </p>
      )}
      {c && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              [c.sentToday, 'You sent today', ''],
              [c.deliveredToday, 'Delivered', ''],
              [c.readToday, 'Read', ''],
              [c.repliedToday, 'Replied', 'text-emerald-700'],
              [c.failedToday, 'Failed', c.failedToday ? 'text-destructive' : ''],
              [
                c.campWaiting,
                'Campaigns waiting for approval',
                c.campWaiting ? 'text-amber-600' : '',
              ],
            ] as [number, string, string][]
          ).map(([n, l, cls]) => (
            <span
              key={l}
              className="rounded-lg border bg-background px-3 py-1.5 text-muted-foreground"
            >
              <b className={`mr-1 text-[15px] text-foreground ${cls}`}>{n}</b>
              {l}
            </span>
          ))}
        </div>
      )}
      {q.isLoading && <p className="text-muted-foreground">Loading…</p>}
      {d && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-2">
          {TEAM.map(([k, name, place, icon], i) => {
            const b = d.bots[k];
            if (!b) return null;
            const [label, dot] = STATE[b.state];
            return (
              <button
                key={k}
                type="button"
                onClick={() => pick(k, i)}
                className={`rounded-xl border p-2 text-left transition hover:bg-muted/40 ${
                  sel === k ? 'border-primary ring-1 ring-primary' : ''
                } ${b.state === 'off' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{icon}</span>
                  <div className="min-w-0">
                    <div className="font-semibold">{name}</div>
                    <div className="text-[10px] text-muted-foreground">{place}</div>
                  </div>
                  <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
                    <span className={`inline-block size-2 rounded-full ${dot}`} />
                    {label}
                  </span>
                </div>
                <div className="mt-1 text-[12px]">{b.metric}</div>
                {b.last && <div className="text-[11px] text-muted-foreground">{b.last}</div>}
              </button>
            );
          })}
        </div>
      )}
      {d && !sel && (
        <p className="text-muted-foreground">
          👆 Click a robot to see what it did for you in the last 7 days.
        </p>
      )}
      {d && sel && (
        <div className="rounded-xl border p-3">
          <div className="mb-1 rounded-lg bg-muted/50 px-3 py-2">
            <b>{selName}:</b> “{d.bots[sel]?.say}”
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
    </div>
  );
}
