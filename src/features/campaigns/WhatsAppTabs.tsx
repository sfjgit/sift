// File: WhatsAppTabs.tsx
// Path: src/features/campaigns/WhatsAppTabs.tsx
//
// The 📣 Campaigns hub's 💬 WhatsApp channel: its own tabs (CASPA view_spoc_csr_dashboard.php WhatsApp tabs).
//   WhatsApp Status (G1)      WhatsAppHub.tsx — Contact Stages, coverage, "Create a campaign for these"
//   📅 Calendly Meetings (G8) the WhatsApp Status list, only SPOCs who booked via Calendly (matched by mobile)
//   WA Create Campaign (G2)   WaCreate.tsx — schedule for 2-level approval, or ▶ Send Now (queued at once)
//   WA Templates (G3)         WaTemplates.tsx — the approved messages as the phone shows them, ✓ Use for campaign
//   WhatsApp Report (G5)      WaReport.tsx — every message and its result, filters, cards, reply, 📥 Excel
//   📧 Email → WhatsApp (G9)  WaEmailReport.tsx — WhatsApp campaigns made from e-mail campaigns, approval + results
//   🤖 Bot Room (G10)          WaBotRoom.tsx — the robots tell what they did with YOUR WhatsApp work
//   ⚙️ Rules (G12)            WaRules.tsx — which WhatsApp parts are on, who is exempt / has none, Send Now limits;
//                             the tabs switched off for me are hidden (useWaRulesMine)
//   WhatsApp Approvals (G4)   WaApprovals.tsx — Waiting for me / I created / All, tick + comment, count on the tab
//   📜 My WhatsApp campaigns (G6) — WaApprovals.tsx WaMyCampaignsDialog
// sift never sends: WhatsApp messages are queued for n8n.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { WaBotRoomPane } from './WaBotRoom';
import { WaRulesPane, useWaRulesMine } from './WaRules';
import { usePermissions } from '@/features/auth/usePermissions';
import { WaApprovalsPane, WaMyCampaignsDialog, useWaApprCount } from './WaApprovals';
import { WaCreatePane } from './WaCreate';
import { WaEmailReportPane } from './WaEmailReport';
import { WaReportPane } from './WaReport';
import { WaTemplatesPane } from './WaTemplates';
import { WaStatusPane, type WaStage } from './WhatsAppHub';

export type WaTab =
  | 'status'
  | 'meet'
  | 'create'
  | 'templates'
  | 'report'
  | 'waem'
  | 'botroom'
  | 'approvals'
  | 'rules';
const WA_TABS: [WaTab, string, string][] = [
  [
    'status',
    'WhatsApp Status',
    'Where every SPOC with a WhatsApp mobile stands, and how many clients are fully covered',
  ],
  ['meet', '📅 Calendly Meetings', 'Only the SPOCs who booked a Calendly meeting'],
  [
    'create',
    'WA Create Campaign',
    'Pick SPOCs by Contact Stage and an approved message; schedule it for approval, or send now',
  ],
  [
    'templates',
    'WA Templates',
    'The WhatsApp messages approved for this list, as they arrive on the phone',
  ],
  [
    'report',
    'WhatsApp Report',
    'Every WhatsApp message and what happened to it: delivered, read, replied, not delivered',
  ],
  [
    'waem',
    '📧 Email → WhatsApp',
    'WhatsApp campaigns made from e-mail campaigns: their approval and results',
  ],
  ['botroom', '🤖 Bot Room', 'The WhatsApp bots — what they did with your messages'],
  [
    'approvals',
    '✅ WhatsApp Approvals',
    'Scheduled WhatsApp campaigns waiting for your approval, the ones you created, and all',
  ],
];

export function WhatsAppPane({
  params,
  initialTab,
}: {
  params: Record<string, unknown>;
  initialTab?: WaTab;
}) {
  const [tab, setTab] = useState<WaTab>(initialTab ?? 'status');
  const [hist, setHist] = useState(false);
  const [repMsg, setRepMsg] = useState('');
  const count = useWaApprCount();
  const { can } = usePermissions();
  const rules = useWaRulesMine().data;
  // G12: the parts switched off for me are hidden (the server refuses them too); ⚙️ Rules for outreach.manage
  const tabs = [
    ...WA_TABS.filter(([t]) => t === 'rules' || !rules?.off.includes(t)),
    ...(can('outreach.manage')
      ? [
          [
            'rules',
            '⚙️ Rules',
            'WhatsApp rules: which parts are on, who is exempt, Send Now limits',
          ] as [WaTab, string, string],
        ]
      : []),
  ];
  const [preset, setPreset] = useState<{
    stage: WaStage | 'all';
    own: boolean;
    msgId?: string;
    client?: string;
  }>({ stage: 'fresh', own: false });
  if (rules?.none && !can('outreach.manage'))
    return (
      <p className="py-6 text-center text-muted-foreground">
        WhatsApp is switched off for your login. Please ask the WhatsApp admin.
      </p>
    );
  const shown = tabs.some(([t]) => t === tab) ? tab : (tabs[0]?.[0] ?? 'rules');
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        {tabs.map(([t, l, hint]) => (
          <Button
            key={t}
            size="sm"
            variant={shown === t ? 'secondary' : 'ghost'}
            title={hint}
            onClick={() => (setTab(t), t === 'report' && setRepMsg(''))}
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
      {(shown === 'status' || shown === 'meet') && (
        <WaStatusPane
          key={shown}
          meetOnly={shown === 'meet'}
          params={params}
          onCreate={(stage, own, client) => {
            setPreset(p => ({ ...p, stage, own, ...(client && { client }) }));
            setTab('create');
          }}
        />
      )}
      {shown === 'create' && (
        <WaCreatePane
          params={params}
          initialStage={preset.stage}
          own={preset.own}
          initialMsgId={preset.msgId}
          initialClient={preset.client}
        />
      )}
      {shown === 'templates' && (
        <WaTemplatesPane
          onUse={msgId => {
            setPreset(p => ({ ...p, msgId }));
            setTab('create');
          }}
          onReport={msg => {
            setRepMsg(msg);
            setTab('report');
          }}
        />
      )}
      {shown === 'report' && (
        <WaReportPane key={repMsg} params={params} initial={{ msg: repMsg }} />
      )}
      {shown === 'waem' && <WaEmailReportPane />}
      {shown === 'botroom' && <WaBotRoomPane />}
      {shown === 'approvals' && <WaApprovalsPane />}
      {shown === 'rules' && <WaRulesPane />}
      {hist && <WaMyCampaignsDialog onClose={() => setHist(false)} />}
    </div>
  );
}
