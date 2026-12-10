// File: useMeetingReminders.ts
// Path: src/features/meetings/useMeetingReminders.ts
//
// Reminders before a meeting, on the web (10 Dec 2026). The phone app has fired a local
// notification 30 minutes before a meeting since 18 Nov; the web fired nothing, so whichever
// device you had open decided whether you were reminded.
//
// Deliberately in-app only — a browser notification when the tab is open, and a toast either
// way. No email timer and no scheduler: automatic email is off by the owner's choice over
// cloud cost, so a reminder that needs a server job would be a reminder that never arrives.
// What that means in practice: the browser must be open. Say so in the UI, don't pretend.
//
// Mounted once in the app shell, so it works on whatever page you are on.

'use client';

import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { meetingsApi } from '@/lib/api/endpoints';
import type { MeetingListItem } from '@/types/meetings';

/** how long before a meeting we say something — the same as the phone app */
export const REMIND_BEFORE_MIN = 30;
const POLL_MS = 5 * 60_000;
/** fired reminders, so a refresh or a second tab doesn't say it all again */
const SEEN_KEY = 'crm:meeting-reminders';

const readSeen = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
};

const writeSeen = (seen: Record<string, number>) => {
  try {
    // keep yesterday's out of it
    const cutoff = Date.now() - 24 * 3600_000;
    const fresh = Object.fromEntries(Object.entries(seen).filter(([, t]) => t > cutoff));
    localStorage.setItem(SEEN_KEY, JSON.stringify(fresh));
  } catch {
    /* private window, or storage is off — reminders still show, they just repeat */
  }
};

const when = (m: MeetingListItem) => (m.dueAt ? new Date(m.dueAt).getTime() : 0);

const line = (m: MeetingListItem) => {
  const at = m.dueAt
    ? new Date(m.dueAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : 'soon';
  const who = m.spoc
    ? ` with ${m.spoc.firstName}${m.spoc.lastName ? ` ${m.spoc.lastName}` : ''}`
    : '';
  return `${m.client.name}${who} at ${at}`;
};

/** ask once, and only after the user has shown they want this page's reminders */
export async function askForNotifications(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

export function useMeetingReminders(enabled = true) {
  const seen = useRef<Record<string, number>>({});
  const timers = useRef<number[]>([]);

  // my meetings in the next day — small, cheap, and the only ones that can be due soon
  const { data } = useQuery({
    queryKey: ['meetings', 'reminders'],
    queryFn: () =>
      meetingsApi.list({
        owner: 'me',
        bucket: 'upcoming',
        limit: 50,
        sortBy: 'dueAt',
        sortDir: 'asc',
        to: new Date(Date.now() + 24 * 3600_000).toISOString(),
      }),
    enabled,
    refetchInterval: POLL_MS,
    staleTime: POLL_MS,
  });

  useEffect(() => {
    if (!enabled || !data) return;
    seen.current = readSeen();

    const fire = (m: MeetingListItem, minsAway: number) => {
      if (seen.current[m.id]) return;
      seen.current[m.id] = Date.now();
      writeSeen(seen.current);
      const title = minsAway <= 1 ? 'Meeting starting now' : `Meeting in ${minsAway} minutes`;
      toast(title, { description: line(m), duration: 15_000 });
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted')
        new Notification(title, { body: line(m), tag: `meeting-${m.id}` });
    };

    // one timer per meeting still ahead of its reminder, fired on the spot if it already passed
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const now = Date.now();
    for (const m of data) {
      const at = when(m);
      if (!at || m.status === 'DONE') continue;
      const remindAt = at - REMIND_BEFORE_MIN * 60_000;
      const minsAway = Math.max(0, Math.round((at - now) / 60_000));
      if (now >= remindAt && now <= at + 60_000) fire(m, minsAway);
      else if (remindAt > now && remindAt - now < POLL_MS * 2)
        timers.current.push(window.setTimeout(() => fire(m, REMIND_BEFORE_MIN), remindAt - now));
    }
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [data, enabled]);

  return { upcoming: data ?? [] };
}
