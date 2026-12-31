// File: LeadsBoard.tsx
// Path: src/features/leads/LeadsBoard.tsx
//
// CASPA's 🎯 Pre MQL pop-up (combined_spoc_dashboard.php sqlOverlay): the cards, one toolbar (Leads · No Assigned
// Sales · 📞 Added · 🎯 B2G PreMQL, ＋ Add, search, stage, dates, business unit, service line) and the table.
// One component: the /leads page and the dashboard's full-screen pop-up both render it.
//
// A card counts what a click on it lists. "Pre MQL" is a lead with no meeting yet, so the cards agree with the
// dashboard's Pre-MQL / MQL / SQL buttons that open this board (CASPA's first card counts every lead: "All leads").

'use client';

import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, RotateCcw, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CONTROL, Count } from '@/components/caspa/kit';
import { PageTitle } from '@/components/common/PageHeader';
import { Combobox } from '@/components/pickers/Combobox';
import { usePermissions } from '@/features/auth/usePermissions';
import { CallHistory, LogCallForm } from '@/features/calls/CallLog';
import { AssignClientsDialog } from '@/features/clients/AssignClientsDialog';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import {
  ClientCell,
  ContactCell,
  JourneyPath,
  PersonChip,
  SpocCell,
  type OpenHistory,
} from '@/features/leads/LeadBits';
import { AddMqlDialog, MqlTable } from '@/features/leads/MqlRecords';
import { AddedTable, PreMqlDialog } from '@/features/leads/PreMql';
import { callPriorityApi, usersApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtInr, fmtNumber, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CALL_STATUS_LABEL, type LeadRow } from '@/types/callPriority';

const PAGE = 100;
const STAGE_NAME = { PRE_MQL: 'Pre MQL', MQL: 'MQL', SQL: 'SQL' } as const;
const cameBy = (r: LeadRow, source: string) => r.added.some(a => a.source === source);

/** every stage the list can be narrowed to; the ones with a card are CASPA's cards, in its order */
const STAGES: { key: string; label: string; card?: string; test: (r: LeadRow) => boolean }[] = [
  {
    key: '',
    label: 'Every stage',
    card: 'All leads',
    test: () => true,
  },
  {
    key: 'pre',
    label: '🎯 Pre MQL (no meeting yet)',
    card: '🎯 Pre MQL (no meeting yet)',
    test: r => r.stage === 'PRE_MQL',
  },
  {
    key: 'email',
    label: '✉ Email replies',
    card: '✉ Email replies',
    test: r => r.emailReplies > 0 || cameBy(r, 'Email'),
  },
  {
    key: 'call',
    label: '📞 Pre Call Received',
    card: '📞 Pre Call Received',
    test: r => cameBy(r, 'Call'),
  },
  {
    key: 'wa',
    label: '💬 WhatsApp replies',
    card: '💬 WhatsApp replies',
    test: r => r.waReplies > 0 || cameBy(r, 'WhatsApp'),
  },
  {
    key: 'li',
    label: '🔗 LinkedIn',
    card: '🔗 LinkedIn',
    test: r => cameBy(r, 'LinkedIn'),
  },
  {
    key: 'mql',
    label: '🤝 MQL (meeting booked)',
    card: '🤝 MQL (meeting booked)',
    test: r => r.stage === 'MQL',
  },
  {
    key: 'sql',
    label: '🏆 SQL (deal closed)',
    card: '🏆 SQL (deal closed)',
    test: r => r.stage === 'SQL',
  },
  { key: 'proposal', label: '📝 Proposal given', test: r => r.proposals > 0 },
  { key: 'notCalled', label: '☎ Not called yet', test: r => !r.callStatus },
  { key: 'manual', label: '✋ Stage set by hand', test: r => !!r.manual },
];

type Tab = 'all' | 'noSales' | 'added' | 'mqlRecords';
const TAB_KEYS: Tab[] = ['all', 'noSales', 'added', 'mqlRecords'];

function exportCsv(rows: LeadRow[]) {
  const head = [
    'Client',
    'SPOC',
    'Designation',
    'Email',
    'Mobile',
    'SPOC By',
    'Assigned Sales',
    'Created By',
    'Business Unit',
    'Service Line',
    'Stage',
    'Last contact',
    'Last reply channel',
    'Last reply campaign',
    'Last reply',
    'Email replies',
    'WhatsApp replies',
    'Added by hand',
    'Call status',
    'Meetings',
    'Proposals',
    'Deals',
    'Revenue (Rs)',
    'Latest comment',
  ];
  const body = rows.map(r => [
    r.client.name,
    r.name,
    r.designation ?? '',
    r.email ?? '',
    r.phone ?? '',
    r.owner?.name ?? '',
    r.assignedSales.map(a => a.name).join('; '),
    r.createdBy?.name ?? '',
    r.businessUnit.name,
    r.serviceLine.name,
    STAGE_NAME[r.stage],
    r.lastContact ? fmtDateTime(r.lastContact) : '',
    r.lastReply?.channel ?? '',
    r.lastReply?.campaign.name ?? '',
    r.lastReply?.subject ?? r.lastReply?.text ?? '',
    r.emailReplies,
    r.waReplies,
    r.added
      .map(a => `${a.source} ${fmtDateTime(a.at)}${a.remarks ? ` — ${a.remarks}` : ''}`)
      .join('; '),
    r.callStatus ? CALL_STATUS_LABEL[r.callStatus] : '',
    r.meetings,
    r.proposals,
    r.deals,
    r.revenueRs,
    r.comment?.text ?? '',
  ]);
  const csv = [head, ...body]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv' }));
  a.download = 'leads.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

/** CASPA's "Last reply" cell: the newest of a campaign reply and a comeback added by hand */
function LastReply({ r }: { r: LeadRow }) {
  const hand = r.added[0];
  if (hand && (!r.lastReply || hand.at > r.lastReply.at))
    return (
      <>
        {fmtDateTime(hand.at)}
        <div className="truncate text-[11px] text-muted-foreground" title={hand.remarks ?? ''}>
          📞 {hand.source} — added by hand
        </div>
      </>
    );
  if (!r.lastReply)
    return (
      <>
        {r.lastContact ? fmtDateTime(r.lastContact) : '—'}
        <div className="text-[11px] text-muted-foreground">no reply · stage set by hand</div>
      </>
    );
  return (
    <>
      {fmtDateTime(r.lastReply.at)}
      <div
        className="truncate text-[11px] text-muted-foreground"
        title={r.lastReply.text ?? r.lastReply.subject ?? ''}
      >
        {r.lastReply.subject ?? r.lastReply.text ?? '(no text)'}
      </div>
    </>
  );
}

export function LeadsBoard() {
  const { isSuperAdmin, can } = usePermissions();
  const canAssign = isSuperAdmin || can('clients.assign');
  const qc = useQueryClient();
  // ?tab=pre|mql|sql — the Dashboard's Pre-MQL / MQL / SQL buttons open the board on that stage;
  // ?owner= and ?f= carry the dashboard's owner and filters, so the board matches the button clicked
  const sp = useSearchParams();
  const asked = sp.get('tab') ?? '';
  const [tab, setTab] = useState<Tab>(TAB_KEYS.includes(asked as Tab) ? (asked as Tab) : 'all');
  const [stage, setStage] = useState(STAGES.some(s => s.key === asked) ? asked : '');
  const [ownerScope] = useState<'me' | 'team' | 'all' | undefined>(() => {
    const o = sp.get('owner');
    return o === 'me' || o === 'team' || o === 'all' ? o : undefined;
  });
  const [filterF] = useState<string | undefined>(() => sp.get('f') || undefined);
  const [owner, setOwner] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [bu, setBu] = useState('');
  const [sl, setSl] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [hist, setHist] = useState<Parameters<OpenHistory>[0] | null>(null);
  const [adding, setAdding] = useState<'pre' | 'mql' | null>(null);
  const [assignFor, setAssignFor] = useState<LeadRow | null>(null);

  const users = useQuery({
    queryKey: ['users', 'options', 'leads'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canAssign,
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
  const addedN = useQuery({
    queryKey: ['leads-manual'],
    queryFn: callPriorityApi.manual,
    select: d => d.length,
  });
  const mqlN = useQuery({
    queryKey: ['leads-mql', false],
    queryFn: () => callPriorityApi.mql(),
    select: d => d.rows.length,
  });

  const all = useMemo(() => q.data?.rows ?? [], [q.data]);
  const names = (pick: (r: LeadRow) => string) => [...new Set(all.map(pick))].sort();
  // the cards count under every filter except the card itself
  const base = useMemo(() => {
    const s = search.trim().toLowerCase();
    return all.filter(
      r =>
        (!bu || r.businessUnit.name === bu) &&
        (!sl || r.serviceLine.name === sl) &&
        (!s ||
          [
            r.name,
            r.client.name,
            r.email,
            r.phone,
            r.designation,
            r.owner?.name,
            r.createdBy?.name,
            r.lastReply?.campaign.name,
            r.lastReply?.subject,
            r.comment?.text,
            r.activity?.what,
            ...r.assignedSales.map(a => a.name),
          ].some(v => v?.toLowerCase().includes(s)))
    );
  }, [all, bu, sl, search]);
  const noSales = useMemo(() => base.filter(r => !r.assignedSales.length), [base]);
  const rows = useMemo(
    () => (tab === 'noSales' ? noSales : base).filter(STAGES.find(s => s.key === stage)!.test),
    [tab, noSales, base, stage]
  );

  const view = JSON.stringify([params, bu, sl, search, tab, stage]);
  const [seen, setSeen] = useState(view);
  const [shown, setShown] = useState(PAGE);
  if (seen !== view) {
    setSeen(view);
    setShown(PAGE);
  }

  const list = tab === 'all' || tab === 'noSales';
  const pick = (key: string) => {
    setStage(key);
    if (!list) setTab('all');
  };
  const n = (v?: number) => (q.isError ? '—' : q.isLoading || v === undefined ? '…' : fmtNumber(v));
  const sum = (f: (r: LeadRow) => number) => rows.reduce((t, r) => t + f(r), 0);
  const revenue = sum(r => r.revenueRs);
  const tabs: [Tab, string, string, { n?: number; failed?: boolean } | null][] = [
    ['all', 'Leads', 'Everyone who came back', null],
    [
      'noSales',
      'No Assigned Sales',
      'The client has no Assigned Sales — assign someone',
      { n: q.data && noSales.length, failed: q.isError },
    ],
    [
      'added',
      '📞 Added',
      'SPOCs who came back by call / WhatsApp / LinkedIn, recorded with ＋ Add Pre MQL',
      { n: addedN.data, failed: addedN.isError },
    ],
    [
      'mqlRecords',
      '🎯 B2G PreMQL',
      'MQL leads with their PDF, recorded with ＋ Add MQL',
      { n: mqlN.data, failed: mqlN.isError },
    ],
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div>
        <PageTitle className="w-fit">🎯 Leads</PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Every email reply, WhatsApp reply and call added is a Pre MQL lead · journey: Pre MQL →
          MQL (meeting booked) → SQL (deal closed)
        </p>
      </div>

      <div
        className={cn(
          'grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5',
          q.isFetching && 'opacity-60'
        )}
      >
        {STAGES.filter(s => s.card).map(s => (
          <button
            key={s.key || 'all'}
            type="button"
            aria-pressed={list && stage === s.key}
            title="Click to see them"
            onClick={() => pick(s.key)}
            className={cn(
              'flex flex-col justify-start rounded-lg border bg-muted/40 px-3.5 py-2.5 text-left hover:bg-muted',
              list && stage === s.key && 'ring-2 ring-violet-600'
            )}
          >
            <b className="block text-[22px] leading-7 tabular">{n(base.filter(s.test).length)}</b>
            <span className="text-[11px] tracking-wide text-muted-foreground uppercase">
              {s.card}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <span className="inline-flex flex-wrap rounded-lg bg-muted p-0.5">
          {tabs.map(([key, label, title, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              title={title}
              onClick={() => setTab(key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-semibold',
                tab === key ? 'bg-violet-600 text-white' : 'hover:bg-background/60'
              )}
            >
              {label}
              {count && <Count {...count} tone={tab === key ? 'on' : undefined} />}
            </button>
          ))}
        </span>
        {canAssign && (
          <Button
            className="h-9 bg-violet-700 text-xs text-white hover:bg-violet-800"
            title="Add a SPOC who came back by call / WhatsApp / LinkedIn"
            onClick={() => setAdding('pre')}
          >
            <Plus /> Add Pre MQL
          </Button>
        )}
        {can('spocs.update') && (
          <Button
            className="h-9 text-xs"
            variant="outline"
            title="Record an MQL with its PDF"
            onClick={() => setAdding('mql')}
          >
            <Plus /> Add MQL
          </Button>
        )}
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search client, SPOC, email, sales…"
          aria-label="Search leads"
          className={cn(CONTROL, 'w-64')}
        />
        {list && (
          <>
            <select
              value={stage}
              onChange={e => setStage(e.target.value)}
              aria-label="Stage"
              className={cn(CONTROL, 'w-52')}
            >
              {STAGES.map(s => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <span
              className="inline-flex items-center gap-1"
              title="Latest reply / call received between these dates"
            >
              📅
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={e => setFrom(e.target.value)}
                aria-label="From"
                className={cn(CONTROL, 'w-34')}
              />
              –
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={e => setTo(e.target.value)}
                aria-label="To"
                className={cn(CONTROL, 'w-34')}
              />
            </span>
            {(bu || names(r => r.businessUnit.name).length > 1) && (
              <select
                value={bu}
                onChange={e => setBu(e.target.value)}
                aria-label="Business unit"
                className={cn(CONTROL, 'w-44')}
              >
                <option value="">Every business unit</option>
                {names(r => r.businessUnit.name).map(v => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            {(sl || names(r => r.serviceLine.name).length > 1) && (
              <select
                value={sl}
                onChange={e => setSl(e.target.value)}
                aria-label="Service line"
                className={cn(CONTROL, 'w-44')}
              >
                <option value="">Every service line</option>
                {names(r => r.serviceLine.name).map(v => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            )}
            {canAssign && (
              <Combobox
                value={owner}
                onChange={setOwner}
                options={[
                  ...(isSuperAdmin ? [] : [{ value: 'all', label: 'My whole team' }]),
                  ...(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) })),
                ]}
                placeholder={isSuperAdmin ? 'Every SPOC By' : 'SPOC By: me'}
                clearable
                className="w-48"
              />
            )}
          </>
        )}
        <Button
          className="h-9 text-xs"
          variant="ghost"
          title="Clear every filter"
          onClick={() => {
            setOwner(null);
            setFrom('');
            setTo('');
            setBu('');
            setSl('');
            setSearch('');
            setStage('');
            setTab('all');
          }}
        >
          <RotateCcw /> Reset
        </Button>
        {list && (
          <>
            <span className="text-xs whitespace-nowrap text-muted-foreground">
              {n(rows.length)} lead(s) · {n(sum(r => r.meetings))} meetings ·{' '}
              {n(sum(r => r.proposals))} proposals
              {revenue > 0 && ` · ${fmtInr(revenue)}`}
            </span>
            <Button
              className="ml-auto h-9 text-xs"
              variant="outline"
              disabled={!rows.length}
              onClick={() => exportCsv(rows)}
            >
              <Download /> Export
            </Button>
          </>
        )}
      </div>

      {tab === 'added' ? (
        <AddedTable canEdit={canAssign} search={search} leads={all} onOpen={setHist} />
      ) : tab === 'mqlRecords' ? (
        <MqlTable search={search} onOpen={setHist} />
      ) : (
        <div className="crm-box crm-scroll min-h-0 flex-1">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th scope="col">#</th>
                <th scope="col">Client</th>
                <th scope="col">SPOC</th>
                <th scope="col">Email / Mobile</th>
                <th scope="col">SPOC By</th>
                <th scope="col">Assigned Sales</th>
                <th scope="col">Created By</th>
                <th scope="col">Business Unit</th>
                <th scope="col">Service Line</th>
                <th scope="col">Last reply</th>
                <th scope="col">Replies</th>
                <th scope="col">Journey</th>
                <th scope="col" className="sticky right-0">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(q.isLoading || q.isError || !rows.length) && (
                <tr>
                  <td colSpan={13} className="py-8 text-center text-muted-foreground">
                    {q.isLoading
                      ? 'Loading…'
                      : q.isError
                        ? `Could not load: ${q.error.message}`
                        : 'No leads here.'}
                  </td>
                </tr>
              )}
              {rows.slice(0, shown).map((r, i) => (
                <Fragment key={r.spocId}>
                  <tr className={cn('align-top', open === r.spocId && 'bg-muted/50')}>
                    <td className="text-muted-foreground tabular">{i + 1}</td>
                    <td>
                      <ClientCell c={r.client} onOpen={setHist} />
                    </td>
                    <td>
                      <SpocCell
                        s={{ id: r.spocId, name: r.name, designation: r.designation }}
                        onOpen={setHist}
                      />
                    </td>
                    <td>
                      <ContactCell email={r.email} phone={r.phone} />
                    </td>
                    <td>{r.owner ? <PersonChip name={r.owner.name} /> : 'not set'}</td>
                    <td className="max-w-52">
                      {r.assignedSales.slice(0, 2).map(a => (
                        <PersonChip key={a.id} name={a.name} />
                      ))}
                      {r.assignedSales.length > 2 && (
                        <span
                          className="text-[11px] text-muted-foreground"
                          title={r.assignedSales.map(a => a.name).join('\n')}
                        >
                          +{r.assignedSales.length - 2} more
                        </span>
                      )}
                      {!r.assignedSales.length && (
                        <span className="text-amber-700 dark:text-amber-400">not set</span>
                      )}
                      {canAssign && (
                        <button
                          type="button"
                          onClick={() => setAssignFor(r)}
                          className="flex items-center gap-0.5 text-[11px] text-blue-700 hover:underline dark:text-blue-400"
                        >
                          <UserPlus className="size-3" />
                          {r.assignedSales.length ? 'Change' : 'Assign sales'}
                        </button>
                      )}
                    </td>
                    <td className="max-w-52">
                      {r.createdBy ? (
                        <PersonChip
                          name={r.createdBy.name}
                          title={
                            r.lastReply
                              ? 'Created the campaign they replied to'
                              : 'Added this Pre MQL by hand'
                          }
                        />
                      ) : (
                        <span title="No campaign reply">—</span>
                      )}
                      {r.lastReply && (
                        <div
                          className="truncate text-[11px] text-muted-foreground"
                          title={r.lastReply.campaign.name}
                        >
                          {r.lastReply.channel === 'WHATSAPP' ? '💬' : '✉'}{' '}
                          {r.lastReply.campaign.name}
                        </div>
                      )}
                    </td>
                    <td>{r.businessUnit.name}</td>
                    <td>{r.serviceLine.name}</td>
                    <td className="max-w-48 min-w-36">
                      <LastReply r={r} />
                    </td>
                    <td className="whitespace-nowrap">
                      {r.emailReplies > 0 && <div>✉ {r.emailReplies} email</div>}
                      {r.waReplies > 0 && (
                        <div className="text-emerald-700 dark:text-emerald-400">
                          💬 {r.waReplies} WhatsApp
                        </div>
                      )}
                      {r.added.length > 0 && (
                        <div className="text-violet-700 dark:text-violet-300">
                          📞 {r.added.length} {r.added[0]!.source}
                        </div>
                      )}
                      {!r.emailReplies && !r.waReplies && !r.added.length && '—'}
                    </td>
                    <td>
                      <JourneyPath l={r} />
                    </td>
                    <td className="sticky right-0 space-y-1 bg-card whitespace-nowrap">
                      <Button
                        size="xs"
                        variant="outline"
                        className="flex w-full"
                        onClick={() => setHist({ kind: 'spoc', id: r.spocId, name: r.name })}
                      >
                        Journey ›
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        className="flex w-full"
                        aria-expanded={open === r.spocId}
                        title="Read the reply, log a call"
                        onClick={() => setOpen(open === r.spocId ? null : r.spocId)}
                      >
                        📞 Call
                      </Button>
                    </td>
                  </tr>
                  {open === r.spocId && (
                    <tr className="bg-muted/30">
                      <td />
                      <td colSpan={12} className="py-3">
                        {/* stays in view however far the wide table is scrolled */}
                        <div className="sticky left-3 w-[min(72rem,calc(100vw-5rem))] space-y-3">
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
                              <span className="text-xs text-muted-foreground">
                                📞 {a.source} · {fmtDateTime(a.at)}
                                {a.by ? ` · added by ${a.by.name}` : ''}
                              </span>
                              {a.remarks && <div>{a.remarks}</div>}
                            </blockquote>
                          ))}
                          <LogCallForm
                            spocId={r.spocId}
                            onSaved={() => void qc.invalidateQueries({ queryKey: ['leads'] })}
                          />
                          <CallHistory spocId={r.spocId} limit={10} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {rows.length > shown && (
            <div className="p-3 text-center">
              <Button size="sm" variant="outline" onClick={() => setShown(shown + PAGE)}>
                Load more ({fmtNumber(rows.length - shown)} left)
              </Button>
            </div>
          )}
        </div>
      )}

      {adding === 'pre' && <PreMqlDialog onClose={() => setAdding(null)} />}
      {adding === 'mql' && <AddMqlDialog onClose={() => setAdding(null)} />}
      {assignFor && (
        <AssignClientsDialog
          open
          onOpenChange={o => !o && setAssignFor(null)}
          clients={[
            {
              id: assignFor.client.id,
              name: assignFor.client.name,
              businessUnit: assignFor.businessUnit,
              assignments: assignFor.assignedSales.map(a => ({
                assignedAt: '',
                user: { id: a.id, firstName: a.name, lastName: null },
              })),
            },
          ]}
          onDone={() => void qc.invalidateQueries({ queryKey: ['leads'] })}
        />
      )}
      {hist?.kind === 'client' && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
      {hist?.kind === 'spoc' && (
        <SpocJourneyDialog spocId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
    </div>
  );
}
