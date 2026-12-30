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
//   📜 My WhatsApp campaigns (G6) — WaApprovals.tsx WaMyCampaignsDialog, opened by 📜 History in WA Create Campaign
// Laid out like CASPA (30 Dec): underlined tabs in its order, then the strip "All in my scope / Only mine" +
// WhatsApp coverage above Status, Create, Templates and Calendly; a coverage number opens its list there.
// sift never sends: WhatsApp messages are queued for n8n.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { StripTab } from '@/components/caspa/kit';
import { WaBotRoomPane } from './WaBotRoom';
import { WaRulesPane, useWaRulesMine } from './WaRules';
import { usePermissions } from '@/features/auth/usePermissions';
import { WaApprovalsPane, WaMyCampaignsDialog, useWaApprCount } from './WaApprovals';
import { WaCreatePane } from './WaCreate';
import { WaEmailReportPane } from './WaEmailReport';
import { WaReportPane, type WaRepFilters } from './WaReport';
import { WaTemplatesPane } from './WaTemplates';
import { WaCoverageStrip, WaStatusPane, type WaCover, type WaStage } from './WhatsAppHub';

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
    'approvals',
    'WhatsApp Approvals',
    'Scheduled WhatsApp campaigns waiting for your approval, the ones you created, and all',
  ],
  [
    'report',
    'WhatsApp Report',
    'Every WhatsApp message and what happened to it: delivered, read, replied, not delivered',
  ],
  [
    'waem',
    '📧 Email → WhatsApp Report',
    'WhatsApp campaigns made from e-mail campaigns: their approval and results',
  ],
  ['meet', '📅 Calendly Meetings', 'Only the SPOCs who booked a Calendly meeting'],
  ['botroom', '🤖 Bot Room', 'The WhatsApp bots — what they did with your messages'],
];

export function WhatsAppPane({
  params,
  initialTab,
}: {
  params: Record<string, unknown>;
  initialTab?: WaTab;
}) {
  const [tab, setTab] = useState<WaTab>(initialTab ?? 'status');
  // CASPA's strip above Status / Create / Templates: whose contacts, and a coverage number opened as a list
  const [own, setOwn] = useState(false);
  const [hist, setHist] = useState(false);
  const [cover, setCover] = useState<WaCover | null>(null);
  const [rep, setRep] = useState<{ f: Partial<WaRepFilters>; campaign?: string }>({ f: {} });
  const [myWaiting, setMyWaiting] = useState(false); // from the Bot Room's "Campaigns waiting approval"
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
    msgId?: string;
    client?: string;
  }>({ stage: 'fresh' });
  if (rules?.none && !can('outreach.manage'))
    return (
      <p className="py-6 text-center text-muted-foreground">
        WhatsApp is switched off for your login. Please ask the WhatsApp admin.
      </p>
    );
  const shown = tabs.some(([t]) => t === tab) ? tab : (tabs[0]?.[0] ?? 'rules');
  const strip = ['status', 'create', 'templates', 'meet'].includes(shown);
  const open = (t: WaTab) => {
    setTab(t);
    setCover(null);
    setMyWaiting(false);
    if (t === 'report') setRep({ f: {} });
    if (t === 'create') setPreset({ stage: 'fresh' });
  };
  const toCreate = (stage: WaStage | 'all', client?: string) => {
    setPreset({ stage, ...(client && { client }) });
    setTab('create');
    setCover(null);
  };
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-end border-b">
        {tabs.map(([t, l, hint]) => (
          <StripTab key={t} on={shown === t && !cover} title={hint} onClick={() => open(t)}>
            {l}
            {t === 'approvals' && !!count.data?.mine && (
              <span className="rounded-full bg-destructive px-1.5 text-[10px] text-white">
                {count.data.mine}
              </span>
            )}
          </StripTab>
        ))}
        <Link
          href="/whatsapp"
          title="What you queued for n8n to send"
          className="-mb-px ml-auto border-b-[3px] border-transparent px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap hover:underline"
        >
          📜 My scheduled WhatsApp
        </Link>
      </div>
      {strip && (
        <WaCoverageStrip
          params={params}
          own={own}
          onOwn={setOwn}
          active={cover}
          onPick={setCover}
        />
      )}
      {strip && cover ? (
        <WaStatusPane key={cover} params={params} own={own} cover={cover} onCreate={toCreate} />
      ) : (
        <>
          {(shown === 'status' || shown === 'meet') && (
            <WaStatusPane
              key={shown}
              meetOnly={shown === 'meet'}
              params={params}
              own={own}
              onCreate={toCreate}
            />
          )}
          {shown === 'create' && (
            <WaCreatePane
              params={params}
              initialStage={preset.stage}
              own={own}
              initialMsgId={preset.msgId}
              initialClient={preset.client}
              onHistory={() => setHist(true)}
            />
          )}
          {shown === 'templates' && (
            <WaTemplatesPane
              onUse={msgId => {
                setPreset({ stage: 'fresh', msgId });
                setTab('create');
              }}
              onReport={msg => {
                setRep({ f: { msg } });
                setTab('report');
              }}
            />
          )}
        </>
      )}
      {shown === 'report' && (
        <WaReportPane
          key={JSON.stringify(rep)}
          params={params}
          initial={rep.f}
          campaign={rep.campaign}
          onLeaveCampaign={() => setRep({ f: {} })}
        />
      )}
      {shown === 'waem' && (
        <WaEmailReportPane
          onOpen={(campaign, res) => {
            setRep({ f: { camp: campaign, ...(res && { res }) }, campaign });
            setTab('report');
          }}
        />
      )}
      {shown === 'botroom' && (
        <WaBotRoomPane
          onWaiting={
            rules?.off.includes('approvals')
              ? undefined
              : () => {
                  setTab('approvals');
                  setMyWaiting(true);
                }
          }
        />
      )}
      {shown === 'approvals' && (
        <WaApprovalsPane
          key={String(myWaiting)}
          initial={myWaiting ? { view: 'created', status: 'pending' } : undefined}
        />
      )}
      {shown === 'rules' && <WaRulesPane />}
      {hist && <WaMyCampaignsDialog onClose={() => setHist(false)} />}
    </div>
  );
}
