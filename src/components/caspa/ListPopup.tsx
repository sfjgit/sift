// File: ListPopup.tsx
// Path: src/components/caspa/ListPopup.tsx
//
// The full-screen list a number opens, as in CASPA: title, a line under it, a bar for search, the rows.

'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { fmtNumber } from '@/lib/format';

/** title, one line under it, an optional bar, and the loading / failed / empty states */
export function ListPopup({
  title,
  meta,
  q,
  empty,
  bar,
  onClose,
  children,
}: {
  title: string;
  meta: ReactNode;
  q: { isLoading: boolean; isError: boolean; refetch: () => unknown };
  /** said instead of the content when there is nothing to list */
  empty?: string | false;
  bar?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{meta}</DialogDescription>
        </DialogHeader>
        {bar && <div className="flex shrink-0 flex-wrap items-center gap-2 px-5 pt-3">{bar}</div>}
        <div className="min-h-0 flex-1 overflow-auto px-5 py-3">
          {q.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
          ) : q.isError ? (
            <p className="py-10 text-center text-sm text-destructive">
              Could not load.{' '}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : empty ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>
          ) : (
            children
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LoadMore({
  left,
  page = 100,
  busy,
  onClick,
}: {
  left: number;
  page?: number;
  busy?: boolean;
  onClick: () => void;
}) {
  if (left <= 0) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      className="mx-auto my-3 flex"
      disabled={busy}
      onClick={onClick}
    >
      {busy ? 'Loading…' : `Load ${fmtNumber(Math.min(page, left))} more`}
    </Button>
  );
}
