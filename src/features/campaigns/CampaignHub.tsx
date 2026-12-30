// File: CampaignHub.tsx
// Path: src/features/campaigns/CampaignHub.tsx
//
// E1 — CASPA's 📣 Campaigns overlay, as a full-screen dialog over the dashboard (quick access).
// The body is CampaignHubContent, the SAME component the real /campaigns page renders — so the
// dialog and the page always hold identical functionality. This file is only the dialog shell.

'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { CampaignHubContent } from './CampaignHubContent';
import type { WaTab } from './WhatsAppTabs';

export function CampaignHubDialog({
  params,
  mailStage,
  onClose,
  initialWa,
}: {
  /** the workspace's list params (every filter) */
  params: Record<string, unknown>;
  /** the mail stage the roster is showing, if any */
  mailStage?: string;
  /** kept for the caller's signature; the hub now filters mail status within itself */
  onStage?: (stage: string | undefined) => void;
  onClose: () => void;
  /** open on 💬 WhatsApp at this tab (the 🔔 waiting popup) */
  initialWa?: WaTab;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="sr-only">
          <DialogTitle>Campaigns</DialogTitle>
          <DialogDescription>Campaign panes following the current dashboard filters</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col p-4 pt-6">
          <CampaignHubContent
            params={params}
            mailStage={mailStage}
            initialWa={initialWa}
            onClose={onClose}
            onEditFilters={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
