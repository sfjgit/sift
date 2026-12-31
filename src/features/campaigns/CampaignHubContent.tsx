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

import { tabOf, useDepTabs, useTabUnits, withTab } from '@/features/workspace/segTabs';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CONTROL, SegSwitch, StripTab } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { campaignApprovalsApi, spocsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CampaignHistoryDialog } from './CampaignHistory';
import { ChannelPane, LinkedinPane } from './ChannelViews';
import { CreateAssignDialog, type CreatePreset } from './CreateAssign';
import { CoverageClients, CoverageTabs, MailStatusDialog, type Which } from './MailStatus';
import { MyClaudeKeyDialog } from './MyClaudeKey';
import { PtplQueuePane } from './PersonalMails';
import { AutoCampaignPane } from './AutoCampaign';
import { PostCampaignPane } from './PostCampaign';
import { SavedTemplatesDialog } from './SavedTemplates';
import { SenderReportDialog } from './SenderReport';
import { WhatsAppPane, type WaTab } from './WhatsAppTabs';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';

export type Channel = 'email' | 'wa' | 'both' | 'li';
export type Tab =
  | 'status'
  | 'create'
  | 'templates'
  | 'queue'
  | 'auto'
  | 'sender'
  | 'postcamp'
  | 'history';

const CHANNELS: [Channel, string][] = [
  ['email', '✉️ Email'],
  ['wa', '💬 WhatsApp'],
  ['both', '✉️+💬 Email & WhatsApp'],
  ['li', '🔗 LinkedIn'],
];
// CASPA's five, in its order, then the panes CASPA keeps elsewhere
const EMAIL_TABS: [Tab, string, string][] = [
  [
    'status',
    'Mail Status',
    'Where the SPOCs in these filters stand: never contacted, mailed, each follow-up',
  ],
  [
    'create',
    'Create Campaign',
    'Tick SPOCs, pick date and mails, assign to your sender mailboxes, send for approval',
  ],
  ['templates', 'Templates', 'The personalised mails already written per SPOC'],
  [
    'sender',
    'Sender Report',
    'Mails by sender domain / email — delivered, opened, clicked, bounced',
  ],
  [
    'postcamp',
    '📈 Post Campaign',
    'Pre / post campaign analysis: who was targeted, what happened, which audience responds; WhatsApp beside it',
  ],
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
  [
    'history',
    '📜 History',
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
  initialTab,
  initialPreset,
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
  /** open on this ✉️ Email tab */
  initialTab?: Tab;
  /** Create Campaign starts on these SPOCs / this client */
  initialPreset?: CreatePreset;
  onClose?: () => void;
  onEditFilters?: () => void;
}) {
  const [chan, setChan] = useState<Channel>(initialWa ? 'wa' : 'email');
  const [tab, setTab] = useState<Tab>(initialTab ?? 'status');
  const units = useTabUnits();
  // the tab picked here; until then the dashboard's own
  const [picked, setSeg] = useState<string | null>(null);
  const seg = picked ?? tabOf(params, units);
  const depTabs = useDepTabs(params, units);
  // The Mail Status chip filters WITHIN the hub (CASPA): picking a stage shows those SPOCs here,
  // it does NOT close the hub and bounce to the main roster.
  const [stage, setStage] = useState<string | undefined>(mailStage);
  /** a coverage tab (Total / Done / Not Done Clients) is open instead of a pane */
  const [cover, setCover] = useState<Which | null>(null);
  const [spocBy, setSpocBy] = useState('');
  const [assigned, setAssigned] = useState('');
  const [keyOpen, setKeyOpen] = useState(false);
  const [preset, setPreset] = useState<CreatePreset | undefined>(initialPreset);

  const base = useMemo(
    () => (picked === null ? params : withTab(params, picked, { b2g: units.b2g, b2b: units.b2b })),
    [params, picked, units.b2g, units.b2b]
  );
  const hubParams = useMemo(
    () => ({
      ...base,
      ...(spocBy && { handlerId: spocBy }),
      ...(assigned && { assignedTo: assigned }),
    }),
    [base, spocBy, assigned]
  );
  const filterCount = useMemo(
    () =>
      Object.entries(params).filter(
        ([k, v]) =>
          !IGNORE.has(k) &&
          v !== undefined &&
          v !== null &&
          v !== '' &&
          !(Array.isArray(v) && !v.length)
      ).length,
    [params]
  );
  const approvals = useQuery({
    queryKey: ['campaign-approvals', 'count'],
    queryFn: campaignApprovalsApi.count,
  });
  // On a page the panes have nowhere to "close" to, so closing is a no-op there.
  const close = onClose ?? (() => {});
  const pane = chan !== 'email' ? null : cover ? 'cover' : tab;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* header, as CASPA: the title, then one line with the filters and the splits */}
      <div className="border-b pb-2.5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          {chan === 'wa' ? (
            <>
              <WhatsAppIcon className="size-5 text-[#128C7E]" /> WhatsApp Pre-Campaign
            </>
          ) : (
            <>📣 Campaigns</>
          )}
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-2.5">
          <span className="text-xs">Based on the current dashboard filters &amp; your scope</span>
          {onEditFilters && (
            <Button
              size="sm"
              variant="outline"
              onClick={onEditFilters}
              title="Change the dashboard filters — every tab here follows them"
            >
              🔍 Filters
              {filterCount > 0 && (
                <span className="rounded-full bg-amber-600 px-1.5 text-[11px] font-bold text-white">
                  {filterCount}
                </span>
              )}
            </Button>
          )}
          <SegSwitch
            value={seg}
            onChange={setSeg}
            options={[
              ...SEGMENTS,
              ...(depTabs.data?.tabs ?? []).map((d): [string, string] => [d, d]),
            ]}
            title="Split by client industry; SPSU / CPSU / Skilling are B2G clients"
          />
          <PeopleSelect
            facet="handlerId"
            all="All SPOC By"
            params={base}
            value={spocBy}
            onChange={setSpocBy}
          />
          <PeopleSelect
            facet="assignedTo"
            all="All Assigned Sales"
            params={base}
            value={assigned}
            onChange={setAssigned}
          />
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
      </div>

      {/* channel bar: each channel shows only its own tabs */}
      <div className="flex flex-wrap gap-2">
        {CHANNELS.map(([c, l]) => (
          <button
            key={c}
            type="button"
            aria-pressed={chan === c}
            onClick={() => setChan(c)}
            className={cn(
              'rounded-lg border px-4 py-1.5 text-sm font-bold',
              chan === c ? 'border-blue-800 bg-blue-800 text-white shadow-sm' : 'hover:bg-muted'
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {chan === 'email' && (
        <div className="flex flex-wrap items-end border-b">
          {EMAIL_TABS.map(([t, l, hint]) => (
            <StripTab
              key={t}
              on={tab === t && !cover}
              title={hint}
              onClick={() => {
                setTab(t);
                setCover(null);
              }}
            >
              {l}
            </StripTab>
          ))}
          <Link
            href="/campaign-approvals"
            title="E-mail campaigns waiting for your approval"
            className="-mb-px border-b-[3px] border-transparent px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap hover:underline"
          >
            ✅ Approvals
            {approvals.data?.mine ? (
              <span className="ml-1 rounded-full bg-destructive px-1.5 text-[10px] text-white">
                {approvals.data.mine}
              </span>
            ) : null}
          </Link>
          <CoverageTabs params={hubParams} active={cover} onPick={setCover} />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {pane === 'cover' && cover && (
          <CoverageClients key={cover} params={hubParams} which={cover} />
        )}
        {pane === 'status' && (
          <MailStatusDialog
            inline
            params={hubParams}
            active={stage ?? ''}
            onStage={s => setStage(s)}
            onClose={close}
          />
        )}
        {pane === 'create' && (
          <CreateAssignDialog
            key={preset ? JSON.stringify(preset) : 'free'}
            inline
            params={hubParams}
            preset={preset}
            onClose={close}
          />
        )}
        {pane === 'templates' && (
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
        {pane === 'queue' && <PtplQueuePane />}
        {pane === 'auto' && (
          <AutoCampaignPane
            params={hubParams}
            onUse={spocIds => {
              setPreset({ spocIds, category: 'CSR' });
              setTab('create');
            }}
          />
        )}
        {pane === 'sender' && <SenderReportDialog inline params={hubParams} onClose={close} />}
        {pane === 'postcamp' && (
          <PostCampaignPane
            params={hubParams}
            onStage={s => {
              setStage(s);
              setTab('status');
            }}
          />
        )}
        {pane === 'history' && <CampaignHistoryDialog inline onClose={close} />}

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

/** CASPA's "All SPOC By" / "All Assigned" dropdowns: only the people behind the current filters, with counts */
function PeopleSelect({
  facet,
  all,
  params,
  value,
  onChange,
}: {
  facet: 'handlerId' | 'assignedTo';
  all: string;
  params: object;
  value: string;
  onChange: (v: string) => void;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'facet', facet, params],
    queryFn: () => spocsApi.facet({ ...params, key: facet }),
    staleTime: 60_000,
  });
  return (
    <select
      className={cn(CONTROL, 'h-8 w-auto max-w-52')}
      value={value}
      onChange={e => onChange(e.target.value)}
      aria-label={all}
    >
      <option value="">{all}</option>
      {(q.data ?? []).map(o => (
        <option key={o.value} value={o.value}>
          {o.label} ({fmtNumber(o.count)})
        </option>
      ))}
    </select>
  );
}
