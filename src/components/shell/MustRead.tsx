// File: MustRead.tsx
// Path: src/components/shell/MustRead.tsx
//
// What a person must see when they log in (25 Dec 2026):
//   • must-read notices (priority) open one at a time, oldest first, in a pop-up that can't be
//     closed — no ✕, no Esc, no click outside — until they press "Got it" on each. One that
//     arrives while they work opens the same way within a minute.
//   • then, once per login, their other unread notifications: open one, ignore one, ignore all,
//     or leave them for later.
// Links (N3, 26 Dec): a notice's link is an "Open" button — in a new tab, so "Got it" still has
// to be pressed here — and addresses in its message are clickable.

'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Check, ExternalLink, Megaphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { NotificationItem, notificationHref } from '@/components/shell/Notifications';
import { useAuth } from '@/features/auth/AuthProvider';
import { notificationKeys } from '@/hooks/queries';
import { notificationsApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { fmtDateTime, fmtRelative } from '@/lib/format';
import { toast } from 'sonner';
import { Linkified, linkLabel, openHref } from '@/lib/links';

export function MustRead() {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: [...notificationKeys.all, 'must-read'],
    queryFn: () => notificationsApi.mustRead(),
    enabled: !!user,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const [busy, setBusy] = useState(false);
  // the "your unread notifications" pop-up: once per login (a new login = a new person or a
  // page load after signing in again), never again on every page change
  const shownFor = useRef<string | null>(null);
  const [showUnread, setShowUnread] = useState(false);
  useEffect(() => {
    if (!user) shownFor.current = null;
  }, [user]);

  const priority = q.data?.priority ?? [];
  const current = priority[0];
  const unread = q.data?.unread ?? 0;
  const latest = q.data?.latest ?? [];

  useEffect(() => {
    if (!user || !q.data || current || shownFor.current === user.id) return;
    shownFor.current = user.id;
    if (unread > 0) setShowUnread(true);
  }, [user, q.data, current, unread]);

  const refresh = () => qc.invalidateQueries({ queryKey: notificationKeys.all });

  const gotIt = async () => {
    if (!current) return;
    setBusy(true);
    try {
      await notificationsApi.markRead(current.id);
      await refresh();
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const ignore = async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      await refresh();
    } catch (e) {
      toast.error(toApiError(e).message);
    }
  };

  const ignoreAll = async () => {
    setBusy(true);
    try {
      // the server never clears a must-read this way
      await notificationsApi.markAllRead();
      await refresh();
      setShowUnread(false);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  // ── 1. must-read: nothing else until each one is acknowledged ──
  if (current)
    return (
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          className="max-w-lg gap-0 p-0"
        >
          <div className="flex items-center gap-2 border-b bg-warning/10 px-5 py-3">
            <span className="flex size-7 items-center justify-center rounded-lg bg-warning/20 text-warning">
              <Megaphone className="size-4" />
            </span>
            <p className="flex-1 text-[13px] font-semibold tracking-wide text-warning uppercase">
              Must read
            </p>
            {priority.length > 1 && (
              <span className="text-xs text-muted-foreground">1 of {priority.length}</span>
            )}
          </div>
          <div className="space-y-2 px-5 py-4">
            <DialogTitle className="text-lg leading-snug">{current.title}</DialogTitle>
            <DialogDescription className="text-xs">
              {current.from ? `From ${current.from} · ` : ''}
              <span title={fmtDateTime(current.createdAt)}>{fmtRelative(current.createdAt)}</span>
            </DialogDescription>
            {current.body && (
              <p className="max-h-[45vh] overflow-y-auto pt-1 text-[14px] leading-relaxed whitespace-pre-line">
                <Linkified text={current.body} newTab />
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 border-t px-5 py-3">
            <p className="text-xs text-muted-foreground">
              {priority.length > 1
                ? `${priority.length - 1} more to read after this one`
                : 'Press “Got it” once you have read it.'}
            </p>
            <div className="flex shrink-0 gap-2">
              {current.link && (
                <Button
                  variant="outline"
                  // a new tab: this pop-up stays until "Got it"
                  onClick={() => window.open(current.link!, '_blank', 'noopener,noreferrer')}
                  title={`Open ${linkLabel(current.link)} in a new tab`}
                >
                  <ExternalLink /> Open
                </Button>
              )}
              <Button onClick={() => void gotIt()} disabled={busy} autoFocus>
                <Check /> Got it
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );

  // ── 2. the rest, once per login ──
  if (!showUnread || !unread) return null;
  return (
    <Dialog open onOpenChange={o => !o && setShowUnread(false)}>
      <DialogContent className="max-w-md gap-0 p-0">
        <div className="flex items-center gap-2 border-b px-4 py-3 pr-12">
          <BellRing className="size-4 text-primary" />
          <DialogTitle className="text-[15px]">
            {unread} unread notification{unread === 1 ? '' : 's'}
          </DialogTitle>
        </div>
        <DialogDescription className="sr-only">
          Your latest unread notifications: open one, ignore it, or ignore them all.
        </DialogDescription>
        <ul className="max-h-[55vh] space-y-0.5 overflow-y-auto p-2">
          {latest.map(n => (
            <li key={n.id} className="group relative">
              <NotificationItem
                n={n}
                onOpen={x => {
                  void notificationsApi.markRead(x.id).then(refresh);
                  setShowUnread(false);
                  openHref(router.push, notificationHref(x));
                }}
              />
              <button
                type="button"
                aria-label="Ignore"
                title="Ignore"
                onClick={() => void ignore(n.id)}
                className="absolute top-2 right-2 rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2 border-t px-4 py-3">
          {unread > latest.length && (
            <Button
              variant="link"
              size="sm"
              className="px-0"
              onClick={() => {
                setShowUnread(false);
                router.push('/notifications');
              }}
            >
              See all {unread}
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowUnread(false)}>
              Later
            </Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void ignoreAll()}>
              Ignore all
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
