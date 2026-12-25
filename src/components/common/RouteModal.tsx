// File: RouteModal.tsx
// Path: src/components/common/RouteModal.tsx
//
// A page shown as a full-screen pop-up over the page you came from (CASPA-style dialogs, 26 Dec).
// Used by the Dashboard's @modal slot: the client / SPOC / list page renders inside unchanged, so
// everything on it works exactly as on its own page.
//
// Deliberately NOT a modal dialog in Radix terms (modal={false}): a modal one locks focus and
// clicks to itself, and the AI assistant and Report-a-problem — which float above everything —
// would stop taking input. Clicking outside never closes it; Esc (when not typing) or ✕ does.

'use client';

import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { ArrowLeft, Maximize2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** true inside a pop-up: pages use it to hold back things meant for a whole screen (page tours) */
const InPopup = createContext(false);
export const useInPopup = () => useContext(InPopup);

const typing = () => {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName.toUpperCase());
};

export function RouteModal({ label, children }: { label: string; children: ReactNode }) {
  const router = useRouter();
  const close = () => router.back();

  // one scrollbar: the page behind stays where it was, but doesn't scroll
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = before;
    };
  }, []);

  return (
    <DialogPrimitive.Root open modal={false} onOpenChange={o => !o && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={e => e.preventDefault()}
          // Esc while typing cancels the edit, not the whole pop-up
          onEscapeKeyDown={e => typing() && e.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col bg-background outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-2"
        >
          <div className="flex h-11 shrink-0 items-center gap-2 border-b bg-muted/40 px-2 md:px-4 print:hidden">
            <Button variant="ghost" size="sm" onClick={close} className="gap-1.5">
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <DialogPrimitive.Title className="min-w-0 truncate text-sm font-medium text-muted-foreground">
              {label}
            </DialogPrimitive.Title>
            <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">
              Esc to close
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Open as a full page"
              onClick={() => window.location.reload()}
            >
              <Maximize2 className="size-4" />
              <span className="sr-only">Open as a full page</span>
            </Button>
            <Button variant="ghost" size="icon-sm" title="Close (Esc)" onClick={close}>
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 md:px-5">
            <InPopup.Provider value>{children}</InPopup.Provider>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
