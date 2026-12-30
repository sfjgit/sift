// File: CampaignHubContent.tsx
// Path: src/features/campaigns/CampaignHubContent.tsx
//
// The shared body of CASPA's 📣 Campaigns suite — every campaign pane (Mail Status, Create,
// Templates, Writing queue, Auto-Campaign, Sender Report, Post Campaign, History + the WhatsApp /
// combined / LinkedIn channels), all following the dashboard's filters. This is rendered in TWO
// shells with no difference in behaviour: as a full-screen dialog over the dashboard
// (CampaignHubDialog, quick access) and as the real /campaigns page. Same component → the page and
// the dialog can never drift. Where it renders is the only difference.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Megaphone } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { campaignApprovalsApi } from '@/lib/api/endpoints';
import { CampaignHistoryDialog } from './CampaignHistory';
import { ChannelPane, LinkedinPane } from './ChannelViews';
import { CreateAssignDialog } from './CreateAssign';
import { CoverageChips, MailStatusDialog } from './MailStatus';
import { MyClaudeKeyDialog } from './MyClaudeKey';
import { PtplQueuePane } from './PersonalMails';
import { AutoCampaignPane } from './AutoCampaign';
import { PostCampaignPane } from './PostCampaign';
import { SavedTemplatesDialog } from './SavedTemplates';
import { SenderReportDialog } from './SenderReport';
import { WhatsAppPane, type WaTab } from './WhatsAppTabs';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';

export type Channel = 'email' | 'wa' | 'both' | 'li';
export type Tab = 'status' | 'create' | 'templates' | 'queue' | 'auto' | 'sender' | 'postcamp' | 'history';

const CHANNELS: [Channel, string][] = [
  ['email', '✉️ Email'],
  ['wa', '💬 WhatsApp'],
  ['both', '✉️+💬 Email & WhatsApp'],
  ['li', '🔗 LinkedIn'],
];
const EMAIL_TABS: [Tab, string, string][] = [
  [
    'status',
    'Mail Status',
    'Where the SPOCs in these filters stand: fresh, mailed, each follow-up; clients done / not done',
  ],
  [
    'create',
    'Create Campaign',
    'Tick SPOCs, pick date and mails, assign to your sender mailboxes, send for approval',
  ],
  ['templates', 'Templates', 'The personalised mails already written per SPOC'],
  [
    'queue',
    '✍️ Writing queue',
    'Personalised mails being written with your Claude key — pause, resume, clear',
  ],
  [
    'auto',
    '⚡ Auto-Campaign',
    'Pick 2 SPOCs per client for every sales person, write their mails, one campaign each — or let the auto-pilot do it daily',
  ],
  ['sender', 'Sender Report', 'Mails by sender domain / email — delivered, opened, clicked, bounced'],
  [
    'postcamp',
    '📈 Post Campaign',
    'Pre / post campaign analysis: who was targeted, what happened, which audience responds; WhatsApp beside it',
  ],
  [
    'history',
    'Campaign History',
    'Every e-mail campaign with its clients, SPOCs, mails sent and pending',
  ],
];
const SEGMENTS: [string, string][] = [
  ['', 'All'],
  ['it', 'IT'],
  ['nonit', 'Non-IT'],
  ['itexp', 'IT-Expenses'],
  ['impl', 'Implementor'],
  ['donor', 'Donor'],
];
const IGNORE = new Set(['segment', 'page', 'limit', 'sortBy', 'sortDir', 'mailStage', 'view']);

export function CampaignHubContent({
  params,
  mailStage,
  initialWa,
  /** Dialog shell passes its close; the page omits it (panes then just stay put). */
  onClose,
  /** What "🔍 Filters" does: the dialog closes so filters can be edited; the page links to /dashboard. */
  onEditFilters,
}: {
  /** the workspace's list params (every filter), already built from the URL slice */
  params: Record<string, unknown>;
  /** the mail stage to start on, if any */
  mailStage?: string;
  /** open on 💬 WhatsApp at this tab */
  initialWa?: WaTab;
  onClose?: () => void;
  onEditFilters?: () => void;
}) {
  const [chan, setChan] = useState<Channel>(initialWa ? 'wa' : 'email');
  const [tab, setTab] = useState<Tab>('status');
  const [seg, setSeg] = useState<string>(String(params.segment ?? ''));
  // The Mail Status chip filters WITHIN the hub (CASPA): picking a stage shows those SPOCs here,
  // it does NOT close the hub and bounce to the main roster.
  const [stage, setStage] = useState<string | undefined>(mailStage);
  const [keyOpen, setKeyOpen] = useState(false);
  const [preset, setPreset] = useState<{ spocIds: string[]; category: string } | undefined>();

  const hubParams = useMemo(() => ({ ...params, segment: seg || undefined }), [params, seg]);
  const filterCount = useMemo(
    () =>
      Object.entries(params).filter(
        ([k, v]) =>
          !IGNORE.has(k) && v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)
      ).length,
    [params]
  );
  const approvals = useQuery({
    queryKey: ['campaign-approvals', 'count'],
    queryFn: campaignApprovalsApi.count,
  });
  // On a page the panes have nowhere to "close" to, so closing is a no-op there.
  const close = onClose ?? (() => {});

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* header strip (plain markup so it works on a page and in a dialog) */}
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {chan === 'wa' ? (
            <>
              <WhatsAppIcon className="size-5 text-[#128C7E]" /> WhatsApp Pre-Campaign
            </>
          ) : (
            <>
              <Megaphone className="size-5 text-violet-600" /> Campaigns
            </>
          )}
        </h2>
        <span className="text-sm text-muted-foreground">
          Based on the current dashboard filters &amp; your scope
        </span>
        {onEditFilters && (
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={onEditFilters}
            title="Change the dashboard filters — every tab here follows them"
          >
            🔍 Filters{filterCount ? ` (${filterCount})` : ''}
          </Button>
        )}
        <span className="inline-flex flex-wrap gap-1" title="Split by client industry">
          {SEGMENTS.map(([v, l]) => (
            <button
              key={v || 'all'}
              type="button"
              onClick={() => setSeg(v)}
              className={`rounded-full border px-2 py-0.5 text-xs ${seg === v ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
            >
              {l}
            </button>
          ))}
        </span>
      </div>

      {/* channel bar: each channel shows only its own tabs */}
      <div className="flex flex-wrap gap-1 border-b pb-2">
        {CHANNELS.map(([c, l]) => (
          <Button key={c} size="sm" variant={chan === c ? 'default' : 'ghost'} onClick={() => setChan(c)}>
            {l}
          </Button>
        ))}
        {chan === 'email' && tab === 'create' && <CoverageChips params={hubParams} />}
      </div>

      {chan === 'email' && (
        <div className="flex flex-wrap items-center gap-1">
          {EMAIL_TABS.map(([t, l, hint]) => (
            <Button
              key={t}
              size="sm"
              variant={tab === t ? 'secondary' : 'ghost'}
              title={hint}
              onClick={() => setTab(t)}
            >
              {l}
            </Button>
          ))}
          <Button size="sm" variant="ghost" asChild title="E-mail campaigns waiting for your approval">
            <Link href="/campaign-approvals">
              ✅ Email Approvals
              {approvals.data?.mine ? (
                <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] text-white">
                  {approvals.data.mine}
                </span>
              ) : null}
            </Link>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => setKeyOpen(true)}
            title="Your own Claude key for personalised mails"
          >
            🔑 My Claude key
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {chan === 'email' && tab === 'status' && (
          <MailStatusDialog
            inline
            params={hubParams}
            active={stage ?? ''}
            onStage={s => setStage(s)}
            onClose={close}
          />
        )}
        {chan === 'email' && tab === 'create' && (
          <CreateAssignDialog
            key={preset ? preset.spocIds.join(',') : 'free'}
            inline
            params={hubParams}
            preset={preset}
            onClose={close}
          />
        )}
        {chan === 'email' && tab === 'templates' && (
          <SavedTemplatesDialog
            inline
            params={hubParams}
            onClose={close}
            onUse={(spocIds, category) => {
              setPreset({ spocIds, category });
              setTab('create');
            }}
          />
        )}
        {chan === 'email' && tab === 'queue' && <PtplQueuePane />}
        {chan === 'email' && tab === 'auto' && <AutoCampaignPane params={hubParams} />}
        {chan === 'email' && tab === 'sender' && <SenderReportDialog inline params={hubParams} onClose={close} />}
        {chan === 'email' && tab === 'postcamp' && <PostCampaignPane />}
        {chan === 'email' && tab === 'history' && <CampaignHistoryDialog inline onClose={close} />}

        {chan === 'wa' && (
          <div className="p-2">
            <WhatsAppPane params={hubParams} initialTab={initialWa} />
          </div>
        )}
        {chan === 'both' && <ChannelPane params={hubParams} />}
        {chan === 'li' && <LinkedinPane params={hubParams} />}
      </div>
      {keyOpen && <MyClaudeKeyDialog onClose={() => setKeyOpen(false)} />}
    </div>
  );
}
