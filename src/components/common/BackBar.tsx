// File: BackBar.tsx
// Path: src/components/common/BackBar.tsx
//
// THE GLOBAL WAY HOME (16 Dec 2026).
//
// Sits on every page, under the header, and appears only when you arrived from somewhere that
// said where it was: a `?ctx=` key written by src/lib/nav/context.ts. It returns you to the exact
// view you left — same filters, same page, same selection — because the href it links to is the
// full URL of that view.
//
// This is the piece that lets a real page do a dialog's job. CASPA opens a modal so you do not
// lose your place; we send you to a page that can do the whole job, and guarantee the way back.

'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useNavContext } from '@/lib/nav/context';

function BackBarInner() {
  const ctx = useNavContext();
  if (!ctx) return null;

  return (
    <div className="mb-3 flex items-center gap-2">
      <Link
        href={ctx.href}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" />
        Back to {ctx.label}
      </Link>
      {ctx.ids.length > 0 && (
        <span className="text-xs text-muted-foreground">
          carrying {ctx.ids.length} selected
        </span>
      )}
    </div>
  );
}

/** Suspense-wrapped: it reads the query string, which a statically rendered route cannot do eagerly. */
export function BackBar() {
  return (
    <Suspense fallback={null}>
      <BackBarInner />
    </Suspense>
  );
}
