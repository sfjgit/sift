// File: PaneShell.tsx
// Path: src/features/campaigns/PaneShell.tsx
//
// One wrapper for the campaign panes (Mail Status, Create & Assign, Templates, Sender Report, Campaign
// History): a dialog when opened from a button, or a plain pane when it sits in a tab of the 📣 Campaigns
// hub (E1, CASPA campaignOverlay).

'use client';

import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function PaneShell({
  inline,
  bare,
  className,
  title,
  description,
  onClose,
  children,
}: {
  inline?: boolean;
  /** inline: no heading — the hub's own tab already names the pane */
  bare?: boolean;
  className?: string;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  if (inline)
    return (
      <div className="space-y-3">
        {!bare && (
          <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
        )}
        {children}
      </div>
    );
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={className}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
