// File: ClientHistoryPanel.tsx
// Path: src/features/journey/ClientHistoryPanel.tsx
//
// CASPA's "🧭 Client & SPOC history" (cjOverlay): a panel from the right that expands to the whole window. The
// client's card (journey, facts, where it stands, next step), then whose SPOCs it is about (the dashboard's or all
// of the client's), what has happened as numbers, and the parts behind them: Timeline, SPOCs, Meetings, Campaigns,
// WhatsApp. Everything on it is counted from the same list of events, so a number and what it opens always agree.

'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Count, StripTab } from '@/components/caspa/kit';
import { LoadMore } from '@/components/caspa/ListPopup';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';
import { MessageLogDialog } from '@/features/campaigns/MessageLog';
import { typedMoney } from '@/features/workspace/typedMoney';
import { journeyApi, spocsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtInr, fmtNumber, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ListParams } from '@/types/api';
import type { ClientHistory, JourneyItem } from '@/types/journey';
import { campaignsOf, kpisOf, matchKind, scopeTo, storyOf, type KpiKey } from './history';

const NONE = <span className="text-muted-foreground">-</span>;
const PAGE = 100;
type Tab = 'tl' | 'sp' | 'mt' | 'cp' | 'wa';

const DOT: Partial<Record<JourneyItem['kind'], string>> = {
  mail: 'bg-sky-500',
  mail_reply: 'bg-emerald-500',
  wa: 'bg-green-600',
  wa_reply: 'bg-emerald-500',
  call: 'bg-amber-500',
  mql: 'bg-violet-500',
  meeting: 'bg-violet-500',
  proposal: 'bg-orange-500',
  deal: 'bg-emerald-600',
};

function Chips({ names, tone }: { names: string[]; tone: 'blue' | 'violet' }) {
  if (!names.length) return NONE;
  return (
    <span className="flex flex-wrap gap-1.5">
      {names.map(n => (
        <span
          key={n}
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
            tone === 'blue'
              ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
              : 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
          )}
        >
          {n}
        </span>
      ))}
    </span>
  );
}

function Fact({
  label,
  wide,
  tone,
  children,
}: {
  label: string;
  wide?: boolean;
  tone?: 'next' | 'warn';
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'border-t px-3 py-2',
        wide && 'sm:col-span-2',
        tone === 'next' && 'bg-sky-500/10 font-semibold text-blue-800 dark:text-sky-200',
        tone === 'warn' && 'bg-amber-500/15 font-semibold text-amber-900 dark:text-amber-200'
      )}
    >
      <div className="mb-0.5 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
        {label}
      </div>
      <div className="text-[13px]">{children}</div>
    </div>
  );
}

const tally = (xs: string[]) => {
  const n = new Map<string, number>();
  for (const x of xs) if (x) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].map(([k, v]) => `${k} · ${v}`);
};

function Card({ d, whose }: { d: ClientHistory; whose: string }) {
  const c = d.client;
  const s = storyOf(d);
  const m = c.money;
  const initials = c.name
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <section className="rounded-xl border border-l-4 border-l-slate-400 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-700 text-sm font-bold text-white">
          {initials || '🏢'}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={`/clients/${c.id}`} className="text-base font-bold hover:underline">
            {c.name}
          </Link>
          <p className="text-[13px] text-muted-foreground">
            {[c.category, c.industry, c.place].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-bold">
          {s.badge}
        </span>
      </div>

      <p className="mt-3 text-[11px] font-bold tracking-wide uppercase">
        Journey <span className="ml-1 font-normal text-muted-foreground normal-case">{whose}</span>
      </p>
      <ol className="mt-1.5 mb-3 grid grid-cols-4">
        {s.steps.map((x, i) => (
          <li
            key={x.name}
            aria-current={x.now ? 'step' : undefined}
            className="relative text-center text-[13px]"
          >
            {i > 0 && (
              <span
                className={cn(
                  'absolute top-[6px] right-1/2 h-0.5 w-full',
                  x.done ? 'bg-violet-600' : 'bg-border'
                )}
              />
            )}
            <span
              className={cn(
                'relative mx-auto mb-1 block size-3.5 rounded-full border-2',
                x.warn
                  ? 'border-amber-500 bg-amber-500'
                  : x.done
                    ? 'border-violet-600 bg-violet-600'
                    : 'border-muted-foreground/50 bg-background',
                x.now && 'ring-4 ring-violet-500/25'
              )}
            />
            <span className={cn(x.now ? 'font-bold' : 'text-muted-foreground')}>{x.name}</span>
            <span className="block text-[11px] text-muted-foreground">{x.sub}</span>
          </li>
        ))}
      </ol>

      <div className="grid overflow-hidden rounded-lg border border-t-0 sm:grid-cols-2 sm:[&>div:nth-child(odd):not(.sm\:col-span-2)]:border-r">
        <Fact label="Client category">{c.category ?? NONE}</Fact>
        <Fact label="Industry">{c.industry ?? NONE}</Fact>
        <Fact label="CSR category">{c.csrCategory ?? NONE}</Fact>
        <Fact label={`CSR spent${m?.csrFy ? ` ${m.csrFy}` : ''}`}>
          {m?.csrSpentRs ? <b>{fmtInr(m.csrSpentRs)}</b> : NONE}
        </Fact>
        <Fact label="Business unit">
          <Chips names={tally(d.spocs.map(x => x.bu))} tone="blue" />
        </Fact>
        <Fact label="Service line">
          <Chips names={tally(d.spocs.map(x => x.sl))} tone="blue" />
        </Fact>
        <Fact label="Assigned sales">
          <Chips names={c.sales} tone="blue" />
        </Fact>
        <Fact label="Assigned to">
          <Chips names={c.assignedTo} tone="violet" />
        </Fact>
        <Fact label="First touch">{s.first ? fmtDateTime(s.first) : NONE}</Fact>
        <Fact label="Last touch">{s.last ? fmtDateTime(s.last) : NONE}</Fact>
        {m && (
          <>
            <Fact label="IT expenses">{typedMoney(m.itExpenses)}</Fact>
            <Fact label="Paid-up capital">
              {typedMoney(m.paidUpRs === null ? null : String(m.paidUpRs))}
            </Fact>
            <Fact label="Authorised capital" wide>
              {typedMoney(m.authorisedCategory ?? (m.authorisedRs ? String(m.authorisedRs) : null))}
            </Fact>
          </>
        )}
        <Fact label="📍 Where it stands now" wide>
          {s.now}
        </Fact>
        <Fact label="➜ Next step" wide tone={s.warn ? 'warn' : 'next'}>
          {s.next}
        </Fact>
      </div>
    </section>
  );
}

function Table({ heads, children }: { heads: string[]; children: ReactNode }) {
  return (
    <div className="crm-box overflow-x-auto">
      <table className="crm-sheet">
        <thead>
          <tr>
            {heads.map(h => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-8 text-center text-[13px] text-muted-foreground">{children}</p>
);

function Body({
  d,
  whose,
  scopeBar,
  startSpoc,
}: {
  d: ClientHistory;
  whose: string;
  scopeBar: ReactNode;
  startSpoc: string | null;
}) {
  const [tab, setTab] = useState<Tab>('tl');
  const [spoc, setSpoc] = useState<string | null>(startSpoc);
  const [kind, setKind] = useState<KpiKey | null>(null);
  const [contactedOnly, setContactedOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [mail, setMail] = useState<{ id: string; name: string; tab: 'EMAIL' | 'WHATSAPP' } | null>(
    null
  );
  const kpis = useMemo(() => kpisOf(d), [d]);
  const camps = useMemo(() => campaignsOf(d), [d]);
  const per = useMemo(() => {
    const by = new Map<string, JourneyItem[]>();
    for (const i of d.items) if (i.spoc) by.set(i.spoc.id, [...(by.get(i.spoc.id) ?? []), i]);
    return by;
  }, [d]);
  const byId = useMemo(() => new Map(d.spocs.map(s => [s.id, s])), [d]);
  // the SPOC it was opened from may not be among this view's SPOCs
  const only = spoc && byId.has(spoc) ? spoc : null;
  const wa = d.items.filter(i => i.kind === 'wa' && i.msg?.sent);
  const list = d.items.filter(i => (!only || i.spoc?.id === only) && (!kind || matchKind(kind, i)));
  const kpi = kpis.find(k => k.key === kind);
  const go = (key: KpiKey, sid: string | null = null) => {
    setShown(PAGE);
    setContactedOnly(key === 'contacted');
    if (key === 'spocs' || key === 'contacted') return setTab('sp');
    if (key === 'campaigns') return setTab('cp');
    if (key === 'meetings' && !sid) return setTab('mt');
    setSpoc(sid);
    setKind(key);
    setTab('tl');
  };
  const pick = (id: string | null) => {
    setSpoc(id);
    setShown(PAGE);
  };
  const active = d.spocs.filter(s => per.has(s.id) || s.id === only);
  const num = (n: number, sid: string, key: KpiKey) =>
    n ? (
      <button
        type="button"
        className="font-medium text-primary hover:underline"
        onClick={() => go(key, sid)}
      >
        {fmtNumber(n)}
      </button>
    ) : (
      0
    );
  const spocRows = d.spocs
    .map(s => ({ s, k: kpisOf(d, per.get(s.id) ?? []) }))
    .filter(r => !contactedOnly || r.k.some(k => k.key === 'contacted' && k.n));
  const tabs: [Tab, string, number][] = [
    ['tl', 'Timeline', d.items.length],
    ['sp', 'SPOCs', d.spocs.length],
    ['mt', 'Meetings', d.meetings.length],
    ['cp', 'Campaigns', camps.length],
    ['wa', 'WhatsApp', wa.length],
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card d={d} whose={whose} />
      {scopeBar}
      <div>
        <h3 className="mb-2 text-[13px] font-bold">
          📊 What has happened{' '}
          <span className="font-normal text-muted-foreground">
            with {whose} · click a number to see those
          </span>
        </h3>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
          {kpis.map(k => (
            <button
              key={k.key}
              type="button"
              title="Show these"
              aria-label={`${k.label}: ${k.n}`}
              onClick={() => go(k.key)}
              className={cn(
                'rounded-lg border px-3 py-2 text-left hover:border-primary/60',
                kind === k.key && tab === 'tl' && 'border-primary bg-primary/5',
                !k.n && 'opacity-60'
              )}
            >
              <b className="block text-lg tabular text-primary">{fmtNumber(k.n)}</b>
              <span className="text-[11px] text-muted-foreground">{k.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap border-b" role="group" aria-label="History parts">
        {tabs.map(([k, label, n]) => (
          <StripTab
            key={k}
            small
            on={tab === k}
            onClick={() => {
              setTab(k);
              setKind(null);
              setContactedOnly(false);
              setShown(PAGE);
            }}
          >
            {label} <Count n={n} />
          </StripTab>
        ))}
      </div>

      {tab === 'tl' && (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {[null, ...active].map(s => {
              const on = (s?.id ?? null) === only;
              return (
                <button
                  key={s?.id ?? 'all'}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(s?.id ?? null)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}
                >
                  {s ? s.name : 'All SPOCs'} ·{' '}
                  {fmtNumber(s ? (per.get(s.id)?.length ?? 0) : d.items.length)}
                </button>
              );
            })}
            {d.spocs.length > active.length && (
              <span className="text-xs text-muted-foreground">
                + {fmtNumber(d.spocs.length - active.length)} SPOC(s) with no activity - see the
                SPOCs tab
              </span>
            )}
          </div>
          {kpi && (
            <p className="mb-3 rounded-md bg-muted/60 px-3 py-1.5 text-[13px]">
              Showing only <b>{kpi.what}</b> ({fmtNumber(list.length)}) ·{' '}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setKind(null)}
              >
                show everything
              </button>
            </p>
          )}
          {!list.length && <Empty>No communication recorded{only ? ' with this SPOC' : ''}.</Empty>}
          <ol className="ml-1.5 border-l-2">
            {list.slice(0, shown).map(i => (
              <li key={i.id} className="relative pb-4 pl-5 text-[13px]">
                <span
                  className={cn(
                    'absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-background',
                    DOT[i.kind] ?? 'bg-muted-foreground/60'
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {fmtDateTime(i.at)} · <b>{i.spoc?.name ?? 'Client'}</b>
                </p>
                <p>
                  <span className="font-medium">{i.title}</span>
                  {i.status && (
                    <span className="ml-2 rounded bg-muted px-1.5 py-px text-[11px] font-semibold">
                      {titleCase(i.status)}
                    </span>
                  )}
                  {i.spoc && i.ref?.channel && (
                    <button
                      type="button"
                      className="ml-2 text-primary hover:underline"
                      onClick={() =>
                        setMail({ id: i.spoc!.id, name: i.spoc!.name, tab: i.ref!.channel! })
                      }
                    >
                      {i.ref.channel === 'EMAIL' ? 'View mail' : 'View message'}
                    </button>
                  )}
                </p>
                {(i.detail || i.by) && (
                  <p className="text-xs whitespace-pre-wrap text-muted-foreground">
                    {[i.detail, i.by && `By: ${i.by}`].filter(Boolean).join(' · ')}
                  </p>
                )}
              </li>
            ))}
          </ol>
          <LoadMore left={list.length - shown} onClick={() => setShown(n => n + PAGE)} />
        </div>
      )}

      {tab === 'sp' && (
        <>
          {contactedOnly && (
            <p className="rounded-md bg-muted/60 px-3 py-1.5 text-[13px]">
              Showing only <b>SPOCs contacted</b> ({fmtNumber(spocRows.length)}) ·{' '}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setContactedOnly(false)}
              >
                show all SPOCs
              </button>
            </p>
          )}
          {!spocRows.length ? (
            <Empty>No SPOCs here.</Empty>
          ) : (
            <Table
              heads={[
                '#', 'Name', 'Designation', 'Business Unit', 'Service Line', 'Email', 'Mobile', 'LinkedIn', 'State',
                'Owner', 'Campaigns', 'Mails', 'Opened', 'Clicked', 'Replies', 'Meetings', 'Last touch',
              ]} // prettier-ignore
            >
              {spocRows.slice(0, shown).map(({ s, k }, i) => {
                const of = (key: KpiKey) => k.find(x => x.key === key)?.n ?? 0;
                const last = storyOf({ ...d, items: per.get(s.id) ?? [] }).last;
                return (
                  <tr key={s.id} className={cn(s.id === only && 'bg-primary/10')}>
                    <td className="tabular">{i + 1}</td>
                    <td className="font-medium whitespace-nowrap">
                      <button
                        type="button"
                        title="Show this SPOC's history"
                        className="text-primary hover:underline"
                        onClick={() => {
                          pick(s.id);
                          setKind(null);
                          setTab('tl');
                        }}
                      >
                        {s.name}
                      </button>
                    </td>
                    <td className="max-w-56 truncate" title={s.designation ?? ''}>
                      {s.designation || NONE}
                    </td>
                    <td>{s.bu}</td>
                    <td className="whitespace-nowrap">{s.sl}</td>
                    <td>{s.email || NONE}</td>
                    <td className="whitespace-nowrap">{s.phone || NONE}</td>
                    <td>
                      {s.linkedin ? (
                        <a
                          href={/^https?:/i.test(s.linkedin) ? s.linkedin : `https://${s.linkedin}`}
                          target="_blank"
                          rel="noreferrer"
                          className="whitespace-nowrap text-primary hover:underline"
                        >
                          🔗 Profile
                        </a>
                      ) : (
                        NONE
                      )}
                    </td>
                    <td className="whitespace-nowrap">{s.state || NONE}</td>
                    <td className="whitespace-nowrap">{s.owner ?? NONE}</td>
                    <td className="tabular">{fmtNumber(of('campaigns'))}</td>
                    <td className="tabular">{num(of('email'), s.id, 'email')}</td>
                    <td className="tabular">{num(of('opened'), s.id, 'opened')}</td>
                    <td className="tabular">{num(of('clicked'), s.id, 'clicked')}</td>
                    <td className="tabular">{num(of('reply'), s.id, 'reply')}</td>
                    <td className="tabular">{num(of('meetings'), s.id, 'meetings')}</td>
                    <td className="whitespace-nowrap">
                      {last ? fmtDateTime(last) : 'Never contacted'}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
          <LoadMore left={spocRows.length - shown} onClick={() => setShown(n => n + PAGE)} />
        </>
      )}

      {tab === 'mt' &&
        (!d.meetings.length ? (
          <Empty>No meetings recorded with this client&apos;s SPOCs.</Empty>
        ) : (
          <Table
            heads={[
              '#', 'Meeting date', 'Business Unit', 'Service Line', 'SPOC', 'Mode', 'Status', 'Proposal', 'Amount',
              'Added by', 'Taken by', 'Remarks',
            ]} // prettier-ignore
          >
            {d.meetings.map((m, i) => (
              <tr key={m.id}>
                <td className="tabular">{i + 1}</td>
                <td className="font-medium whitespace-nowrap">{fmtDateTime(m.at)}</td>
                <td>{(m.spoc && byId.get(m.spoc.id)?.bu) || NONE}</td>
                <td className="whitespace-nowrap">{(m.spoc && byId.get(m.spoc.id)?.sl) || NONE}</td>
                <td className="whitespace-nowrap">{m.spoc?.name ?? NONE}</td>
                <td>{m.mode || NONE}</td>
                <td>{m.status || NONE}</td>
                <td>{m.proposal || NONE}</td>
                <td className="tabular">{m.amountRs === null ? NONE : fmtInr(m.amountRs)}</td>
                <td className="whitespace-nowrap">{m.addedBy ?? NONE}</td>
                <td className="whitespace-nowrap">{m.takenBy ?? NONE}</td>
                <td className="min-w-56 whitespace-pre-wrap">{m.remarks || NONE}</td>
              </tr>
            ))}
          </Table>
        ))}

      {tab === 'cp' &&
        (!camps.length ? (
          <Empty>This client&apos;s SPOCs are not in any campaign.</Empty>
        ) : (
          <Table
            heads={[
              '#', 'Campaign', 'Date', 'Created by', 'SPOCs', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Replied', 'Unsub',
            ]} // prettier-ignore
          >
            {camps.map((c, i) => (
              <tr key={c.id}>
                <td className="tabular">{i + 1}</td>
                <td className="min-w-52 font-medium">
                  <CampaignLink id={c.id} name={c.name} />
                </td>
                <td className="whitespace-nowrap">{fmtDateTime(c.date)}</td>
                <td className="whitespace-nowrap">{c.by ?? NONE}</td>
                {[c.spocs, c.sent, c.delivered, c.opened, c.clicked, c.replied, c.unsub].map(
                  (n, k) => (
                    <td key={k} className={cn('tabular', !n && 'text-muted-foreground')}>
                      {fmtNumber(n)}
                    </td>
                  )
                )}
              </tr>
            ))}
          </Table>
        ))}

      {tab === 'wa' &&
        (!wa.length ? (
          <Empty>No WhatsApp messages sent to this client&apos;s SPOCs.</Empty>
        ) : (
          <Table
            heads={[
              '#',
              'Sent',
              'Business Unit',
              'Service Line',
              'SPOC',
              'Message',
              'Status',
              'Sent by',
              '',
            ]}
          >
            {wa.map((w, i) => (
              <tr key={w.id}>
                <td className="tabular">{i + 1}</td>
                <td className="font-medium whitespace-nowrap">{fmtDateTime(w.at)}</td>
                <td>{(w.spoc && byId.get(w.spoc.id)?.bu) || NONE}</td>
                <td className="whitespace-nowrap">{(w.spoc && byId.get(w.spoc.id)?.sl) || NONE}</td>
                <td className="whitespace-nowrap">{w.spoc?.name ?? NONE}</td>
                <td>{w.title.replace(/^WhatsApp · /, '')}</td>
                <td>{w.msg?.status === 'OPENED' ? 'Read' : titleCase(w.status)}</td>
                <td className="whitespace-nowrap">{w.by ?? NONE}</td>
                <td>
                  {w.spoc && (
                    <button
                      type="button"
                      className="whitespace-nowrap text-primary hover:underline"
                      onClick={() =>
                        setMail({ id: w.spoc!.id, name: w.spoc!.name, tab: 'WHATSAPP' })
                      }
                    >
                      View message
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ))}

      {mail && (
        <MessageLogDialog
          spocId={mail.id}
          spocName={mail.name}
          initialTab={mail.tab}
          onClose={() => setMail(null)}
        />
      )}
    </div>
  );
}

export function ClientHistoryDialog({
  clientId,
  name,
  spocId = null,
  params,
  onClose,
}: {
  clientId: string;
  name: string;
  /** opened from one SPOC: its events first, the others one click away */
  spocId?: string | null;
  /** the dashboard's filters: adds "This dashboard's SPOCs" */
  params?: ListParams;
  onClose: () => void;
}) {
  const [wide, setWide] = useState(false);
  const [all, setAll] = useState(false);
  const q = useQuery({
    queryKey: ['journey', 'client', clientId, null],
    queryFn: () => journeyApi.client(clientId),
  });
  const mine = useQuery({
    queryKey: ['spocs', 'client-summary-spocs', clientId, params],
    queryFn: () => spocsApi.clientSummarySpocs(clientId, params!),
    enabled: !!params,
  });
  const full = q.data;
  const ids = useMemo(
    () => (mine.data?.length ? new Set(mine.data.map(s => s.id)) : null),
    [mine.data]
  );
  const m = full && ids ? full.spocs.filter(s => ids.has(s.id)).length : 0;
  const a = full?.spocs.length ?? 0;
  const split = m > 0 && m < a;
  const onlyMine = split && !all;
  const d = useMemo(() => (full && onlyMine ? scopeTo(full, ids!) : full), [full, onlyMine, ids]);
  // wait for the dashboard's SPOCs too, or the numbers would change under the reader
  const loading = q.isLoading || (!!params && mine.isLoading);

  const scopeBar = params && full && (
    <div className="flex flex-wrap items-center gap-2 text-[13px]">
      {split ? (
        <>
          <span className="font-semibold">Show:</span>
          {(
            [
              [false, "This dashboard's SPOCs", m],
              [true, 'All SPOCs of this client', a],
            ] as const
          ).map(([v, label, n]) => (
            <button
              key={label}
              type="button"
              aria-pressed={all === v}
              onClick={() => setAll(v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold',
                all === v ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'
              )}
            >
              {label} <b className="tabular opacity-80">{fmtNumber(n)}</b>
            </button>
          ))}
        </>
      ) : (
        <span className="text-muted-foreground">
          {m
            ? `All ${fmtNumber(a)} SPOC(s) of this client count on this dashboard.`
            : "None of this client's SPOCs are in the dashboard's filters, so the whole client is shown."}
        </span>
      )}
    </div>
  );

  return (
    <Sheet open onOpenChange={o => !o && onClose()}>
      <SheetContent
        className={cn(
          'gap-0 data-[side=right]:w-full',
          wide ? 'data-[side=right]:sm:max-w-none' : 'data-[side=right]:sm:max-w-[44rem]'
        )}
      >
        <header className="flex shrink-0 items-start gap-3 border-b px-5 py-3 pr-14">
          <div className="min-w-0 flex-1">
            <SheetTitle>🧭 Client &amp; SPOC history</SheetTitle>
            <SheetDescription>
              Every SPOC of the client and every mail, reply, meeting and proposal
            </SheetDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setWide(w => !w)}>
            {wide ? '🗗 Smaller' : '⛶ Expand'}
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Loading the history of {name}…
            </p>
          ) : q.isError || !d ? (
            <p className="py-10 text-center text-sm text-destructive">
              Could not load the history.{' '}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <Body
              key={onlyMine ? 'mine' : 'all'}
              d={d}
              whose={onlyMine ? "this dashboard's SPOCs" : 'all SPOCs of this client'}
              scopeBar={scopeBar}
              startSpoc={spocId}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
