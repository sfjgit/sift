// File: WhatsAppTabs.tsx
// Path: src/features/campaigns/WhatsAppTabs.tsx
//
// The 📣 Campaigns hub's 💬 WhatsApp channel: its own tabs (CASPA view_spoc_csr_dashboard.php WhatsApp tabs).
//   WhatsApp Status (G1)      WhatsAppHub.tsx — Contact Stages, coverage, "Create a campaign for these"
//   WA Create Campaign (G2)   WaCreate.tsx — schedule for 2-level approval, or ▶ Send Now (queued at once)
//   WhatsApp Approvals (G4)   WaApprovals.tsx — Waiting for me / I created / All, tick + comment, count on the tab
//   📜 My WhatsApp campaigns (G6) — WaApprovals.tsx WaMyCampaignsDialog
// sift never sends: WhatsApp messages are queued for n8n.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { WaApprovalsPane, WaMyCampaignsDialog, useWaApprCount } from './WaApprovals';
import { WaCreatePane } from './WaCreate';
import { WaStatusPane, type WaStage } from './WhatsAppHub';

type WaTab = 'status' | 'create' | 'approvals';
const WA_TABS: [WaTab, string, string][] = [
  [
    'status',
    'WhatsApp Status',
    'Where every SPOC with a WhatsApp mobile stands, and how many clients are fully covered',
  ],
  [
    'create',
    'WA Create Campaign',
    'Pick SPOCs by Contact Stage and an approved message; schedule it for approval, or send now',
  ],
  [
    'approvals',
    '✅ WhatsApp Approvals',
    'Scheduled WhatsApp campaigns waiting for your approval, the ones you created, and all',
  ],
];

export function WhatsAppPane({ params }: { params: Record<string, unknown> }) {
  const [tab, setTab] = useState<WaTab>('status');
  const [hist, setHist] = useState(false);
  const count = useWaApprCount();
  const [preset, setPreset] = useState<{ stage: WaStage | 'all'; own: boolean }>({
    stage: 'fresh',
    own: false,
  });
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        {WA_TABS.map(([t, l, hint]) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? 'secondary' : 'ghost'}
            title={hint}
            onClick={() => setTab(t)}
          >
            {l}
            {t === 'approvals' && !!count.data?.mine && (
              <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] text-white">
                {count.data.mine}
              </span>
            )}
          </Button>
        ))}
        <Button
          size="sm"
          variant="ghost"
          title="WhatsApp campaigns you created and where they are in approval"
          onClick={() => setHist(true)}
        >
          📜 History
        </Button>
        <Button size="sm" variant="ghost" asChild title="What you queued for n8n to send">
          <Link href="/whatsapp">📜 My scheduled WhatsApp</Link>
        </Button>
      </div>
      {tab === 'status' && (
        <WaStatusPane
          params={params}
          onCreate={(stage, own) => {
            setPreset({ stage, own });
            setTab('create');
          }}
        />
      )}
      {tab === 'create' && (
        <WaCreatePane params={params} initialStage={preset.stage} own={preset.own} />
      )}
      {tab === 'approvals' && <WaApprovalsPane />}
      {hist && <WaMyCampaignsDialog onClose={() => setHist(false)} />}
    </div>
  );
}
