// File: page.tsx
// Path: src/app/(app)/leads/page.tsx
//
// 🎯 Leads — CASPA's Pre MQL / MQL / SQL board (combined_spoc_dashboard.php ?api=sql_leads), DERIVED:
// every SPOC who replied to a campaign (email or WhatsApp) or was marked by hand is a lead;
// a booked meeting makes it MQL, a closed deal / signed MOU makes it SQL. One row per lead,
// with replies, the last reply itself, the call status, meetings, proposals, deals, revenue.
// Expanding a row logs a call (CASPA's after-the-call update) and shows the call history.
// CASPA "＋ Add Pre MQL" records a comeback by call / WhatsApp / LinkedIn (📞 Added tab);
// CASPA "No SPOC By" = the client has no Assigned Sales → "Assign sales" merges people in.

'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  Download,
  MessageCircle,
  Mail,
  Plus,
  RotateCcw,
  Route,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { CallHistory, LogCallForm } from '@/features/calls/CallLog';
import { SpocJourneyDialog } from '@/features/journey/Journey';
import { AssignClientsDialog } from '@/features/clients/AssignClientsDialog';
import { AddedTable, PreMqlDialog } from '@/features/leads/PreMql';
import { AddMqlDialog, MqlTable } from '@/features/leads/MqlRecords';
import { callPriorityApi, usersApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';
import { fmtDateTime, fmtInr, fmtNumber, fullName } from '@/lib/format';
import { CALL_STATUS_LABEL, callTone, type LeadRow, type LeadsBoard } from '@/types/callPriority';

type Tab =
  | 'all'
  | 'pre'
  | 'mql'
  | 'sql'
  | 'email'
  | 'wa'
  | 'added'
  | 'mqlRecords'
  | 'manual'
  | 'notCalled'
  | 'noSales'
  | 'noOwner';
const STAGE: Record<LeadRow['stage'], { label: string; tone: 'warning' | 'info' | 'success' }> = {
  PRE_MQL: { label: 'Pre MQL', tone: 'warning' },
  MQL: { label: 'MQL', tone: 'info' },
  SQL: { label: 'SQL', tone: 'success' },
};

const TABS: {
  key: Tab;
  label: string;
  hint: string;
  count: (c: LeadsBoard['counts']) => number;
  test: (r: LeadRow) => boolean;
}[] = [
  {
    key: 'all',
    label: 'All leads',
    hint: 'replied, or marked by hand',
    count: c => c.leads,
    test: () => true,
  },
  {
    key: 'pre',
    label: '🎯 Pre MQL',
    hint: 'replied — no meeting yet',
    count: c => c.preMql,
    test: r => r.stage === 'PRE_MQL',
  },
  {
    key: 'mql',
    label: '🤝 MQL',
    hint: 'a meeting is booked',
    count: c => c.mql,
    test: r => r.stage === 'MQL',
  },
  {
    key: 'sql',
    label: '🏆 SQL',
    hint: 'deal closed / MOU signed',
    count: c => c.sql,
    test: r => r.stage === 'SQL',
  },
  {
    key: 'email',
    label: '✉ Email replies',
    hint: 'replied to a mail campaign',
    count: c => c.emailReplies,
    test: r => r.emailReplies > 0,
  },
  {
    key: 'wa',
    label: '💬 WhatsApp replies',
    hint: 'replied on WhatsApp',
    count: c => c.waReplies,
    test: r => r.waReplies > 0,
  },
  {
    key: 'added',
    label: '📞 Added',
    hint: 'came back by call / WhatsApp / LinkedIn — recorded with ＋ Add Pre MQL',
    count: c => c.added,
    test: r => r.added.length > 0,
  },
  {
    key: 'mqlRecords',
    label: '📄 MQL + PDF',
    hint: 'MQL records with their PDF — recorded with ＋ Add MQL (CASPA B2G My MQL)',
    count: () => 0, // counted from /leads/mql, not the board
    test: () => false,
  },
  {
    key: 'manual',
    label: 'Stage by hand',
    hint: 'stage set by a person',
    count: c => c.manual,
    test: r => !!r.manual,
  },
  {
    key: 'notCalled',
    label: 'Not called',
    hint: 'no call logged yet',
    count: c => c.notCalled,
    test: r => !r.callStatus,
  },
  {
    key: 'noSales',
    label: 'No assigned sales',
    hint: 'the client has no Assigned Sales — assign someone',
    count: c => c.noSales,
    test: r => !r.assignedSales.length,
  },
  {
    key: 'noOwner',
    label: 'No SPOC By',
    hint: 'nobody owns the SPOC',
    count: c => c.noOwner,
    test: r => !r.owner,
  },
];

function exportCsv(rows: LeadRow[]) {
  const head = [
    'Stage',
    'SPOC',
    'Designation',
    'Email',
    'Mobile',
    'Client',
    'SPOC By',
    'Assigned Sales',
    'Email replies',
    'WhatsApp replies',
    'Last contact',
    'Last reply channel',
    'Last reply campaign',
    'Last reply',
    'Call status',
    'Meetings',
    'Proposals',
    'Deals',
    'Revenue (Rs)',
    'Added by hand',
  ];
  const body = rows.map(r => [
    STAGE[r.stage].label,
    r.name,
    r.designation ?? '',
    r.email ?? '',
    r.phone ?? '',
    r.client.name,
    r.owner?.name ?? '',
    r.assignedSales.map(a => a.name).join('; '),
    r.emailReplies,
    r.waReplies,
    r.lastContact ? fmtDateTime(r.lastContact) : '',
    r.lastReply?.channel ?? '',
    r.lastReply?.campaign.name ?? '',
    r.lastReply?.subject ?? r.lastReply?.text ?? '',
    r.callStatus ? CALL_STATUS_LABEL[r.callStatus] : '',
    r.meetings,
    r.proposals,
    r.deals,
    r.revenueRs,
    r.added
      .map(a => `${a.source} ${fmtDateTime(a.at)}${a.remarks ? ` — ${a.remarks}` : ''}`)
      .join('; '),
  ]);
  const csv = [head, ...body]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
  a.download = 'leads.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function LeadsPage() {
  const { isSuperAdmin, can } = usePermissions();
  const canPickOwner = isSuperAdmin || can('clients.assign');
  const qc = useQueryClient();
  // ?tab=pre|mql|sql — the Dashboard's Pre-MQL / MQL / SQL buttons open the board on that stage,
  // and ?owner=me|team|all carries the dashboard's owner so the board matches the button clicked
  const sp = useSearchParams();
  const asked = sp.get('tab');
  const [tab, setTab] = useState<Tab>(TABS.some(t => t.key === asked) ? (asked as Tab) : 'all');
  const [ownerScope] = useState<'me' | 'team' | 'all' | undefined>(() => {
    const o = sp.get('owner');
    return o === 'me' || o === 'team' || o === 'all' ? o : undefined;
  });
  // the dashboard's active filter slice, carried so the board matches the button that opened it
  const [filterF] = useState<string | undefined>(() => sp.get('f') || undefined);
  const [owner, setOwner] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [journey, setJourney] = useState<{ id: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [addingMql, setAddingMql] = useState(false);
  const mqlCount = useQuery({
    queryKey: ['leads-mql', false],
    queryFn: () => callPriorityApi.mql(),
    select: d => d.rows.length,
  });
  const [assignFor, setAssignFor] = useState<LeadRow | null>(null);
  const canAssign = isSuperAdmin || can('clients.assign');

  const users = useQuery({
    queryKey: ['users', 'options', 'leads'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canPickOwner,
  });
  const params = useMemo(
    () => ({
      ...(from && { from }),
      ...(to && { to }),
      ...(owner ? { userId: owner } : ownerScope ? { owner: ownerScope } : {}),
      ...(filterF ? { f: filterF } : {}),
    }),
    [from, to, owner, ownerScope, filterF]
  );
  const q = useQuery({ queryKey: ['leads', params], queryFn: () => callPriorityApi.leads(params) });
  const c = q.data?.counts;

  const rows = useMemo(() => {
    const t = TABS.find(x => x.key === tab)!;
    const s = search.trim().toLowerCase();
    return (q.data?.rows ?? []).filter(
      r =>
        t.test(r) &&
        (!s ||
          [r.name, r.client.name, r.email, r.phone, r.designation, r.owner?.name].some(v =>
            v?.toLowerCase().includes(s)
          ))
    );
  }, [q.data, tab, search]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="Every SPOC who replied (email or WhatsApp) or was marked by hand. A booked meeting makes it MQL; a closed deal makes it SQL.">
            Leads
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Pre MQL → MQL → SQL, worked out from replies, meetings and deals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canPickOwner && (
            <Combobox
              value={owner}
              onChange={setOwner}
              options={[
                ...(isSuperAdmin ? [] : [{ value: 'all', label: 'My whole team' }]),
                ...(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) })),
              ]}
              placeholder={isSuperAdmin ? 'Every SPOC By' : 'Me'}
              clearable
              className="w-52"
            />
          )}
          <span className="text-xs text-muted-foreground">Last contact</span>
          <Input
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
            className="w-38"
            aria-label="From"
          />
          <Input
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
            className="w-38"
            aria-label="To"
          />
          {canAssign && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Add Pre MQL
            </Button>
          )}
          {can('spocs.update') && (
            <Button size="sm" variant="outline" onClick={() => setAddingMql(true)}>
              <Plus /> Add MQL
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setOwner(null);
              setFrom('');
              setTo('');
              setSearch('');
              setTab('all');
            }}
          >
            <RotateCcw /> Reset
          </Button>
        </div>
      </div>

      {/* the funnel as one table: click a figure to filter */}
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead>
            <tr>
              {TABS.map(t => (
                <th
                  key={t.key}
                  scope="col"
                  className="text-center whitespace-nowrap"
                  title={t.hint}
                >
                  {t.label}
                </th>
              ))}
              <th scope="col" className="text-center whitespace-nowrap">
                Meetings
              </th>
              <th scope="col" className="text-center whitespace-nowrap">
                Proposals
              </th>
              <th scope="col" className="text-center whitespace-nowrap">
                Revenue
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {TABS.map(t => (
                <td key={t.key} className="text-center">
                  <button
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={cn(
                      'rounded px-2 py-0.5 text-base font-semibold tabular-nums hover:bg-muted',
                      tab === t.key && 'bg-primary text-primary-foreground hover:bg-primary'
                    )}
                  >
                    {t.key === 'mqlRecords'
                      ? mqlCount.data != null
                        ? fmtNumber(mqlCount.data)
                        : '…'
                      : c
                        ? fmtNumber(t.count(c))
                        : '…'}
                  </button>
                </td>
              ))}
              <td className="text-center tabular-nums">{c ? fmtNumber(c.meetings) : '…'}</td>
              <td className="text-center tabular-nums">{c ? fmtNumber(c.proposals) : '…'}</td>
              <td className="text-center tabular-nums">{c ? fmtInr(c.revenueRs) : '…'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search SPOC, client, owner…"
            className="w-64"
          />
          <span className="text-[13px] text-muted-foreground">
            {tab === 'added'
              ? 'every entry added by hand'
              : tab === 'mqlRecords'
                ? 'MQL records with their PDF'
                : `${fmtNumber(rows.length)} leads`}
          </span>
        </div>
        <Button
          size="xs"
          variant="outline"
          disabled={!rows.length || tab === 'added' || tab === 'mqlRecords'}
          onClick={() => exportCsv(rows)}
        >
          <Download /> Export
        </Button>
      </div>

      {tab === 'added' ? (
        <AddedTable canEdit={canAssign} search={search} />
      ) : tab === 'mqlRecords' ? (
        <MqlTable search={search} />
      ) : (
        <div className="crm-box crm-scroll min-h-0 flex-1">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col" className="w-8" />
                <th scope="col">Stage</th>
                <th scope="col">SPOC</th>
                <th scope="col">Client</th>
                <th scope="col">SPOC by</th>
                <th scope="col">Assigned sales</th>
                <th scope="col" className="text-center">
                  Replies
                </th>
                <th scope="col">Last contact</th>
                <th scope="col">Last reply</th>
                <th scope="col">Call status</th>
                <th scope="col" className="text-right">
                  Meetings
                </th>
                <th scope="col" className="text-right">
                  Proposals
                </th>
                <th scope="col" className="text-right">
                  Deals
                </th>
                <th scope="col" className="text-right">
                  Revenue
                </th>
              </tr>
            </thead>
            <tbody>
              {q.isLoading && (
                <tr>
                  <td colSpan={14} className="py-6 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              )}
              {!q.isLoading && !rows.length && (
                <tr>
                  <td colSpan={14} className="py-6 text-center text-muted-foreground">
                    No leads here.
                  </td>
                </tr>
              )}
              {rows.map(r => {
                const isOpen = open === r.spocId;
                return (
                  <Fragment key={r.spocId}>
                    <tr className={cn(isOpen && 'bg-muted/50')}>
                      <td>
                        <button
                          type="button"
                          onClick={() => setOpen(isOpen ? null : r.spocId)}
                          aria-label="Log a call"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {isOpen ? (
                            <ChevronDown className="size-4" />
                          ) : (
                            <ChevronRight className="size-4" />
                          )}
                        </button>
                      </td>
                      <td>
                        <Pill tone={STAGE[r.stage].tone}>{STAGE[r.stage].label}</Pill>
                        {r.manual && (
                          <div
                            className="text-[11px] text-muted-foreground"
                            title={r.manual.by ? `by ${r.manual.by.name}` : undefined}
                          >
                            marked by hand
                          </div>
                        )}
                        {r.added[0] && (
                          <div
                            className="text-[11px] text-muted-foreground"
                            title={r.added
                              .map(
                                a =>
                                  `${a.source} · ${fmtDateTime(a.at)}${a.remarks ? ` — ${a.remarks}` : ''}`
                              )
                              .join('\n')}
                          >
                            📞 {r.added[0].source}
                            {r.added.length > 1 ? ` +${r.added.length - 1}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <Link href={`/spocs/${r.spocId}`} className="font-medium hover:underline">
                          {r.name}
                        </Link>
                        <div
                          className="max-w-48 truncate text-[11px] text-muted-foreground"
                          title={r.designation ?? ''}
                        >
                          {r.designation ?? ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => setJourney({ id: r.spocId, name: r.name })}
                          className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline"
                        >
                          <Route className="size-3" /> Journey
                        </button>
                      </td>
                      <td className="max-w-56 truncate" title={r.client.name}>
                        <Link href={`/clients/${r.client.id}`} className="hover:underline">
                          {r.client.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">
                        {r.owner?.name ?? <span className="text-amber-600">— none —</span>}
                      </td>
                      <td className="max-w-44" title={r.assignedSales.map(a => a.name).join(', ')}>
                        <div className="truncate">
                          {r.assignedSales.map(a => a.name).join(', ') || (
                            <span className="text-amber-600">— none —</span>
                          )}
                        </div>
                        {canAssign && (
                          <button
                            type="button"
                            onClick={() => setAssignFor(r)}
                            className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline"
                          >
                            <UserPlus className="size-3" />{' '}
                            {r.assignedSales.length ? 'Change' : 'Assign sales'}
                          </button>
                        )}
                      </td>
                      <td className="text-center whitespace-nowrap tabular-nums">
                        {r.emailReplies > 0 && (
                          <span className="inline-flex items-center gap-0.5" title="email replies">
                            <Mail className="size-3" />
                            {r.emailReplies}
                          </span>
                        )}
                        {r.emailReplies > 0 && r.waReplies > 0 && ' · '}
                        {r.waReplies > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 text-emerald-700"
                            title="WhatsApp replies"
                          >
                            <MessageCircle className="size-3" />
                            {r.waReplies}
                          </span>
                        )}
                        {!r.emailReplies && !r.waReplies && (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {r.lastContact ? fmtDateTime(r.lastContact) : '—'}
                      </td>
                      <td className="max-w-72">
                        {r.lastReply ? (
                          <>
                            <div
                              className="truncate"
                              title={r.lastReply.text ?? r.lastReply.subject ?? ''}
                            >
                              {r.lastReply.subject ?? r.lastReply.text ?? '(no text)'}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {r.lastReply.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'} ·{' '}
                              {r.lastReply.campaign.name}
                            </div>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {r.callStatus ? (
                          <Pill tone={callTone(r.callStatus)}>
                            {CALL_STATUS_LABEL[r.callStatus]}
                          </Pill>
                        ) : (
                          <span className="text-muted-foreground">Not called</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums">{r.meetings || '—'}</td>
                      <td className="text-right tabular-nums">{r.proposals || '—'}</td>
                      <td className="text-right tabular-nums">{r.deals || '—'}</td>
                      <td className="text-right whitespace-nowrap tabular-nums">
                        {r.revenueRs ? fmtInr(r.revenueRs) : '—'}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-muted/30">
                        <td />
                        <td colSpan={13} className="space-y-3 py-3">
                          {r.lastReply?.text && (
                            <blockquote className="border-l-2 pl-3 text-sm whitespace-pre-wrap">
                              {r.lastReply.text}
                            </blockquote>
                          )}
                          {r.added.map(a => (
                            <blockquote
                              key={a.id}
                              className="border-l-2 border-amber-400 pl-3 text-sm whitespace-pre-wrap"
                            >
                              <span className="text-[12px] text-muted-foreground">
                                📞 {a.source} · {fmtDateTime(a.at)}
                                {a.by ? ` · added by ${a.by.name}` : ''}
                              </span>
                              {a.remarks && <div>{a.remarks}</div>}
                            </blockquote>
                          ))}
                          <LogCallForm spocId={r.spocId} />
                          <CallHistory spocId={r.spocId} limit={10} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {adding && <PreMqlDialog onClose={() => setAdding(false)} />}
      {addingMql && <AddMqlDialog onClose={() => setAddingMql(false)} />}
      {assignFor && (
        <AssignClientsDialog
          open
          onOpenChange={o => !o && setAssignFor(null)}
          clients={[
            {
              id: assignFor.client.id,
              name: assignFor.client.name,
              assignments: assignFor.assignedSales.map(a => ({
                assignedAt: '',
                user: { id: a.id, firstName: a.name, lastName: null },
              })),
            },
          ]}
          onDone={() => void qc.invalidateQueries({ queryKey: ['leads'] })}
        />
      )}
      {journey && (
        <SpocJourneyDialog
          spocId={journey.id}
          name={journey.name}
          onClose={() => setJourney(null)}
        />
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <LeadsPage />
    </RequirePermission>
  );
}
