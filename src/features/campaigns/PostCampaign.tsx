// File: PostCampaign.tsx
// Path: src/features/campaigns/PostCampaign.tsx
//
// H1 — CASPA's 📈 Post Campaign (view_spoc_csr_dashboard.php ppOpen / ppLoad / ppRender, the ✉️ Email channel's
// "postcamp" tab; GET /campaigns/post-analysis): pre / post analysis of the e-mail campaigns in a date range.
//   Before the campaign   who was targeted — campaigns, recipients, SPOCs, clients; by type, state, CSR category, designation
//   After the campaign    what happened — sent → delivered → opened → clicked → replied, unsubscribed, bounced, meetings;
//                         💬 WhatsApp to the same clients in the same dates; funnel, outcome mix, main mail vs
//                         follow-ups, daily activity
//   Pre vs post           which audience responds — per business type / state / CSR category / designation
//   Campaigns · Clients · Clients & SPOCs   the rows behind the numbers (a number opens the clients / SPOCs behind it)
// Dates default to the last 30 days (CASPA). Not in sift: bot clicks / actual opens and the financial bands.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api, toApiError } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';

type Tot = {
  target: number;
  sent: number;
  del: number;
  open: number;
  click: number;
  rep: number;
  unsub: number;
  bounce: number;
  meet: number;
};
type LV = { label: string; value: number };
interface PP {
  empty: boolean;
  campaignList: { id: string; name: string; date: string }[];
  truncated?: boolean;
  pre: {
    campaigns: number;
    recipients: number;
    spocs: number;
    clients: number;
    byType: LV[];
    byState: LV[];
    byCategory: LV[];
    byDesignation: LV[];
  };
  post: {
    totals: Tot;
    proposals: number;
    mix: number[];
    stages: { stage: string; sent: number; del: number; open: number; click: number }[];
    daily: { date: string; sent: number; replies: number }[];
  };
  segments: Record<'type' | 'state' | 'category' | 'designation', ({ label: string } & Tot)[]>;
  campaigns: ({
    id: string;
    name: string;
    date: string;
    category: string;
    status: string;
    createdBy: string;
  } & Tot)[];
  clients: {
    id: string;
    name: string;
    type: string;
    state: string;
    category: string;
    csrSpent: string;
    spocsTargeted: number;
    campaigns: number;
    sent: number;
    open: number;
    click: number;
    rep: number;
    meet: number;
    last: string | null;
    waSpocs: number;
    waSent: number;
    waRep: number;
  }[];
  spocs: {
    id: string;
    clientId: string;
    client: string;
    type: string;
    category: string;
    csrSpent: string;
    state: string;
    name: string;
    designation: string;
    email: string;
    mobile: string;
    location: string;
    callStatus: string;
    mails: number;
    campaigns: number;
    last: string | null;
    campaignNames: string;
    waSent: number;
    waDel: number;
    waRead: number;
    waRep: number;
    waFail: number;
    waLast: string | null;
    waProgs: string;
  }[];
  wa: {
    totals: {
      messaged: number;
      sent: number;
      del: number;
      read: number;
      rep: number;
      fail: number;
      replied: number;
    };
    programmes: {
      name: string;
      spocs: number;
      sent: number;
      fail: number;
      rep: number;
      first: string | null;
      last: string | null;
    }[];
  };
}

type PTab = 'before' | 'after' | 'prepost' | 'camps' | 'clients' | 'details';
const TABS: [PTab, string][] = [
  ['before', 'Before the campaign'],
  ['after', 'After the campaign'],
  ['prepost', 'Pre vs post'],
  ['camps', 'Campaigns'],
  ['clients', 'Clients'],
  ['details', 'Clients & SPOCs'],
];
const SEGS: [keyof PP['segments'], string][] = [
  ['type', 'Business type'],
  ['state', 'State'],
  ['category', 'CSR category'],
  ['designation', 'Designation'],
];
type Outcome = 'sent' | 'open' | 'click' | 'rep' | 'meet';
type CliFilter = { m?: Outcome; dim?: 'type' | 'state' | 'category'; val?: string };
type SpocFilter = {
  wa?: 'sent' | 'del' | 'read' | 'rep' | 'fail' | 'none';
  des?: string;
  prog?: string;
};
const OUT_LABEL: Record<Outcome, string> = {
  sent: 'mailed',
  open: 'opened',
  click: 'clicked',
  rep: 'replied',
  meet: 'with a meeting',
};
const WA_LABEL: Record<NonNullable<SpocFilter['wa']>, string> = {
  sent: 'messaged on WhatsApp',
  del: 'whose WhatsApp was delivered',
  read: 'who read the WhatsApp',
  rep: 'who replied on WhatsApp',
  fail: 'with a failed WhatsApp',
  none: 'not messaged on WhatsApp',
};

const ps = (a: number, b: number) => (b ? `${((a * 100) / b).toFixed(1)}%` : '—');
const day = (d: Date) => d.toISOString().slice(0, 10);
const Bar = ({ v, max }: { v: number; max: number }) => (
  <span
    className="inline-block h-2 rounded bg-primary/60 align-middle"
    style={{ width: `${Math.round((max ? v / max : 0) * 120)}px` }}
  />
);

function Tbl({ heads, children }: { heads: string[]; children: React.ReactNode }) {
  return (
    <div className="crm-box crm-scroll max-h-[55vh]">
      <table className="crm-sheet">
        <thead className="sticky top-0 z-10">
          <tr>
            {heads.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border p-2">
      <h4 className="mb-1 font-semibold">{title}</h4>
      {children}
    </div>
  );
}
/** a number that opens the rows behind it */
function N({ n, on }: { n: number; on?: () => void }) {
  if (!n || !on) return <>{fmtNumber(n)}</>;
  return (
    <button type="button" className="text-primary hover:underline" onClick={on}>
      {fmtNumber(n)}
    </button>
  );
}

export function PostCampaignPane() {
  const [from, setFrom] = useState(() => day(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(() => day(new Date()));
  const [camp, setCamp] = useState('');
  const [tab, setTab] = useState<PTab>('after');
  const [seg, setSeg] = useState<keyof PP['segments']>('type');
  const [cf, setCf] = useState<CliFilter>({});
  const [sf, setSf] = useState<SpocFilter>({});
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(300);
  const params = useMemo(() => ({ from, to, ...(camp && { campaign: camp }) }), [from, to, camp]);
  const r = useQuery({
    queryKey: ['campaigns', 'post-analysis', params],
    queryFn: () => api.get<PP>('/campaigns/post-analysis', params),
    enabled: !!from && !!to && from <= to,
  });
  const D = r.data && !r.data.empty ? r.data : null;
  const toClients = (f: CliFilter) => (setCf(f), setQ(''), setLimit(300), setTab('clients'));
  const toSpocs = (f: SpocFilter) => (setSf(f), setQ(''), setLimit(300), setTab('details'));

  const clientRows = useMemo(() => {
    if (!D) return [];
    const ql = q.trim().toLowerCase();
    return D.clients.filter(
      c =>
        (!cf.m || c[cf.m] > 0) &&
        (!cf.dim || c[cf.dim] === cf.val) &&
        (!ql || `${c.name} ${c.state} ${c.category} ${c.type}`.toLowerCase().includes(ql))
    );
  }, [D, cf, q]);
  const spocRows = useMemo(() => {
    if (!D) return [];
    const ql = q.trim().toLowerCase();
    const w = sf.wa;
    return D.spocs.filter(
      s =>
        (!w ||
          (w === 'none'
            ? !s.waSent
            : (w === 'sent'
                ? s.waSent
                : w === 'del'
                  ? s.waDel
                  : w === 'read'
                    ? s.waRead
                    : w === 'rep'
                      ? s.waRep
                      : s.waFail) > 0)) &&
        (!sf.des || (s.designation.trim() || 'Not given') === sf.des) &&
        (!sf.prog || s.waProgs.split(', ').includes(sf.prog)) &&
        (!ql ||
          `${s.client} ${s.name} ${s.email} ${s.designation} ${s.state}`.toLowerCase().includes(ql))
    );
  }, [D, sf, q]);
  const count: Record<PTab, number | undefined> = D
    ? {
        before: D.pre.clients,
        after: D.post.totals.sent,
        prepost: D.segments[seg].length,
        camps: D.campaigns.length,
        clients: D.clients.length,
        details: D.spocs.length,
      }
    : ({} as Record<PTab, undefined>);

  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">📈 Post Campaign</span>
        <label className="flex items-center gap-1">
          From
          <input
            type="date"
            className="h-7 rounded border bg-background px-2"
            value={from}
            max={to}
            onChange={e => (setFrom(e.target.value), setCamp(''))}
          />
        </label>
        <label className="flex items-center gap-1">
          to
          <input
            type="date"
            className="h-7 rounded border bg-background px-2"
            value={to}
            min={from}
            onChange={e => (setTo(e.target.value), setCamp(''))}
          />
        </label>
        <select
          className="h-7 max-w-80 rounded border bg-background px-2"
          value={camp}
          onChange={e => setCamp(e.target.value)}
        >
          <option value="">All campaigns in these dates</option>
          {(r.data?.campaignList ?? []).map(c => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.date}
            </option>
          ))}
        </select>
        <Button size="sm" variant="ghost" onClick={() => void r.refetch()}>
          ↻ Refresh
        </Button>
        {r.isFetching && (
          <span className="text-muted-foreground">Working out the campaign analysis…</span>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        {TABS.map(([k, l]) => (
          <Button
            key={k}
            size="sm"
            variant={tab === k ? 'secondary' : 'ghost'}
            onClick={() => setTab(k)}
          >
            {l}
            <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px]">
              {count[k] === undefined ? '…' : fmtNumber(count[k]!)}
            </span>
          </Button>
        ))}
      </div>
      {r.isError && <p className="text-destructive">{toApiError(r.error).message}</p>}
      {r.data?.empty && (
        <p className="py-6 text-center text-muted-foreground">No e-mail campaign in these dates.</p>
      )}
      {D?.truncated && (
        <p className="text-amber-700">
          Very many recipients: the first 60,000 are counted. Narrow the dates.
        </p>
      )}

      {D && tab === 'before' && (
        <div className="space-y-2">
          <p className="text-muted-foreground">
            Who was targeted — unique clients and SPOCs in the campaign lists · click a number for
            the clients behind it
          </p>
          <Tbl heads={['Before the campaign', 'Count', 'Note']}>
            <tr>
              <td>Campaigns</td>
              <td>
                <N n={D.pre.campaigns} on={() => setTab('camps')} />
              </td>
              <td />
            </tr>
            <tr>
              <td>Recipients targeted</td>
              <td>{fmtNumber(D.pre.recipients)}</td>
              <td>one per campaign × SPOC × mail (main + follow-ups)</td>
            </tr>
            <tr>
              <td>Unique SPOCs</td>
              <td>
                <N n={D.pre.spocs} on={() => toSpocs({})} />
              </td>
              <td>
                {D.pre.clients ? `${(D.pre.spocs / D.pre.clients).toFixed(1)} per client` : ''}
              </td>
            </tr>
            <tr>
              <td>Unique clients</td>
              <td>
                <N n={D.pre.clients} on={() => toClients({})} />
              </td>
              <td />
            </tr>
          </Tbl>
          <div className="grid gap-2 md:grid-cols-2">
            {(
              [
                ['Clients by business type', D.pre.byType, 'type'],
                ['Clients by state (top 12)', D.pre.byState, 'state'],
                ['Clients by CSR category (top 12)', D.pre.byCategory, 'category'],
                ['SPOCs by designation (top 12)', D.pre.byDesignation, 'designation'],
              ] as [string, LV[], 'type' | 'state' | 'category' | 'designation'][]
            ).map(([title, list, dim]) => {
              const mx = Math.max(1, ...list.map(x => x.value));
              return (
                <Card key={title} title={title}>
                  <Tbl heads={['', 'Count', '']}>
                    {list.map(x => (
                      <tr key={x.label}>
                        <td>{x.label}</td>
                        <td>
                          <N
                            n={x.value}
                            on={
                              x.label === 'Others'
                                ? undefined
                                : dim === 'designation'
                                  ? () => toSpocs({ des: x.label })
                                  : () => toClients({ dim, val: x.label })
                            }
                          />
                        </td>
                        <td>
                          <Bar v={x.value} max={mx} />
                        </td>
                      </tr>
                    ))}
                  </Tbl>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {D && tab === 'after' && <AfterView D={D} toClients={toClients} toSpocs={toSpocs} />}

      {D && tab === 'prepost' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {SEGS.map(([k, l]) => (
              <Button
                key={k}
                size="sm"
                variant={seg === k ? 'secondary' : 'ghost'}
                onClick={() => setSeg(k)}
              >
                {l}
              </Button>
            ))}
          </div>
          <p className="text-muted-foreground">
            Which audience responds — rates are against delivered mails in each segment · click a
            number for the clients / SPOCs
          </p>
          <Tbl
            heads={[
              'Segment',
              'Recipients',
              'Sent',
              'Delivered',
              'Open %',
              'Click %',
              'Replies',
              'Reply %',
              'Unsub',
              'Meetings',
            ]}
          >
            {D.segments[seg].map(x => {
              const go =
                seg === 'designation'
                  ? () => toSpocs({ des: x.label })
                  : (m?: Outcome) => toClients({ dim: seg, val: x.label, ...(m && { m }) });
              return (
                <tr key={x.label}>
                  <td>
                    <b>{x.label}</b>
                  </td>
                  <td>
                    <N n={x.target} on={() => go()} />
                  </td>
                  <td>{fmtNumber(x.sent)}</td>
                  <td>{fmtNumber(x.del)}</td>
                  <td>{ps(x.open, x.del)}</td>
                  <td>{ps(x.click, x.del)}</td>
                  <td>
                    <N n={x.rep} on={() => go('rep')} />
                  </td>
                  <td>{ps(x.rep, x.del)}</td>
                  <td>{fmtNumber(x.unsub)}</td>
                  <td>{fmtNumber(x.meet)}</td>
                </tr>
              );
            })}
          </Tbl>
        </div>
      )}

      {D && tab === 'camps' && (
        <Tbl
          heads={[
            'Campaign',
            'Date',
            'Category',
            'Status',
            'Created by',
            'Recipients',
            'Sent',
            'Delivered',
            'Open %',
            'Click %',
            'Replies',
            'Reply %',
            'Unsub',
            'Bounced',
            'Meetings',
          ]}
        >
          {D.campaigns.map(c => (
            <tr key={c.id}>
              <td>
                <Link className="hover:underline" href={`/campaigns/${c.id}`}>
                  {c.name}
                </Link>
              </td>
              <td className="whitespace-nowrap">{c.date}</td>
              <td>{c.category || '-'}</td>
              <td>{c.status}</td>
              <td>{c.createdBy}</td>
              <td>{fmtNumber(c.target)}</td>
              <td>{fmtNumber(c.sent)}</td>
              <td>{fmtNumber(c.del)}</td>
              <td>{ps(c.open, c.del)}</td>
              <td>{ps(c.click, c.del)}</td>
              <td>{fmtNumber(c.rep)}</td>
              <td>{ps(c.rep, c.del)}</td>
              <td>{fmtNumber(c.unsub)}</td>
              <td>{fmtNumber(c.bounce)}</td>
              <td>{fmtNumber(c.meet)}</td>
            </tr>
          ))}
          {(() => {
            const T = D.campaigns.reduce(
              (a, c) => {
                (Object.keys(a) as (keyof Tot)[]).forEach(k => (a[k] += c[k]));
                return a;
              },
              {
                target: 0,
                sent: 0,
                del: 0,
                open: 0,
                click: 0,
                rep: 0,
                unsub: 0,
                bounce: 0,
                meet: 0,
              } as Tot
            );
            return (
              <tr className="bg-muted font-semibold">
                <td>Total ({fmtNumber(D.campaigns.length)} campaigns)</td>
                <td colSpan={4} />
                <td>{fmtNumber(T.target)}</td>
                <td>{fmtNumber(T.sent)}</td>
                <td>{fmtNumber(T.del)}</td>
                <td>{ps(T.open, T.del)}</td>
                <td>{ps(T.click, T.del)}</td>
                <td>{fmtNumber(T.rep)}</td>
                <td>{ps(T.rep, T.del)}</td>
                <td>{fmtNumber(T.unsub)}</td>
                <td>{fmtNumber(T.bounce)}</td>
                <td>{fmtNumber(T.meet)}</td>
              </tr>
            );
          })()}
        </Tbl>
      )}

      {D && tab === 'clients' && (
        <div className="space-y-1">
          {(cf.m || cf.dim) && (
            <p>
              Showing clients {cf.m && <b>{OUT_LABEL[cf.m]}</b>}
              {cf.dim && (
                <>
                  {' '}
                  · <b>{cf.val}</b>
                </>
              )}{' '}
              ·{' '}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setCf({})}
              >
                show all
              </button>
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              type="search"
              className="h-7 w-64 rounded border bg-background px-2"
              placeholder="Search client, state, category…"
              value={q}
              onChange={e => (setQ(e.target.value), setLimit(300))}
            />
            <span className="text-muted-foreground">{fmtNumber(clientRows.length)} client(s)</span>
          </div>
          <Tbl
            heads={[
              'Client',
              'Type',
              'State',
              'CSR category',
              'CSR spent (latest FY)',
              'SPOCs targeted',
              'Campaigns',
              'Sent',
              'Opened',
              'Clicked',
              'Replied',
              'Meetings',
              'Last sent',
              'WA SPOCs',
              'WA sent',
              'WA replies',
            ]}
          >
            {clientRows.slice(0, limit).map(c => (
              <tr key={c.id}>
                <td>
                  <Link className="hover:underline" href={`/clients/${c.id}`}>
                    {c.name}
                  </Link>
                </td>
                <td>{c.type}</td>
                <td>{c.state}</td>
                <td>{c.category}</td>
                <td>{c.csrSpent ? <b>{c.csrSpent}</b> : '—'}</td>
                <td>{fmtNumber(c.spocsTargeted)}</td>
                <td>{fmtNumber(c.campaigns)}</td>
                <td>{fmtNumber(c.sent)}</td>
                <td>{fmtNumber(c.open)}</td>
                <td>{fmtNumber(c.click)}</td>
                <td>{fmtNumber(c.rep)}</td>
                <td>{fmtNumber(c.meet)}</td>
                <td className="whitespace-nowrap">{c.last ?? '—'}</td>
                <td>{fmtNumber(c.waSpocs)}</td>
                <td>{fmtNumber(c.waSent)}</td>
                <td>{fmtNumber(c.waRep)}</td>
              </tr>
            ))}
          </Tbl>
          {clientRows.length > limit && (
            <Button size="sm" variant="ghost" onClick={() => setLimit(l => l + 300)}>
              Show {Math.min(300, clientRows.length - limit)} more
            </Button>
          )}
        </div>
      )}

      {D && tab === 'details' && (
        <div className="space-y-1">
          {(sf.wa || sf.des || sf.prog) && (
            <p>
              Showing SPOCs {sf.wa && <b>{WA_LABEL[sf.wa]}</b>}
              {sf.prog && (
                <>
                  {' '}
                  · WhatsApp <b>{sf.prog}</b>
                </>
              )}
              {sf.des && (
                <>
                  {' '}
                  · designation <b>{sf.des}</b>
                </>
              )}{' '}
              ·{' '}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setSf({})}
              >
                show all
              </button>
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              type="search"
              className="h-7 w-64 rounded border bg-background px-2"
              placeholder="Search client, SPOC, email, designation…"
              value={q}
              onChange={e => (setQ(e.target.value), setLimit(300))}
            />
            <span className="text-muted-foreground">
              {fmtNumber(spocRows.length)} SPOC(s) of{' '}
              {fmtNumber(new Set(spocRows.map(s => s.clientId)).size)} client(s) · mails / campaigns
              = in the dates above
            </span>
          </div>
          <Tbl
            heads={[
              'Client',
              'CSR category',
              'CSR spent',
              'State',
              'SPOC',
              'Designation',
              'Email',
              'Mobile',
              'Location',
              'Call status',
              'Mails',
              'Campaigns',
              'Last mail',
              'Campaign names',
              'WA sent',
              'WA delivered',
              'WA read',
              'WA replies',
              'Last WhatsApp',
              'WhatsApp messages',
            ]}
          >
            {spocRows.slice(0, limit).map(s => (
              <tr key={s.id}>
                <td>
                  <Link className="hover:underline" href={`/clients/${s.clientId}`}>
                    {s.client}
                  </Link>
                </td>
                <td>{s.category}</td>
                <td>{s.csrSpent || '—'}</td>
                <td>{s.state || '-'}</td>
                <td>
                  <Link className="hover:underline" href={`/spocs/${s.id}`}>
                    {s.name || '-'}
                  </Link>
                </td>
                <td>{s.designation || '-'}</td>
                <td>{s.email || '-'}</td>
                <td>{s.mobile || '-'}</td>
                <td>{s.location || '-'}</td>
                <td>{s.callStatus || '-'}</td>
                <td>{fmtNumber(s.mails)}</td>
                <td>{fmtNumber(s.campaigns)}</td>
                <td className="whitespace-nowrap">{s.last ?? '-'}</td>
                <td className="min-w-40">{s.campaignNames}</td>
                <td>
                  {fmtNumber(s.waSent)}
                  {s.waFail > 0 && (
                    <div className="text-[10px] text-destructive">{s.waFail} failed</div>
                  )}
                </td>
                <td>{fmtNumber(s.waDel)}</td>
                <td>{fmtNumber(s.waRead)}</td>
                <td>{fmtNumber(s.waRep)}</td>
                <td className="whitespace-nowrap">{s.waLast ? s.waLast.slice(0, 10) : '-'}</td>
                <td className="min-w-40">{s.waProgs || '-'}</td>
              </tr>
            ))}
          </Tbl>
          {spocRows.length > limit && (
            <Button size="sm" variant="ghost" onClick={() => setLimit(l => l + 300)}>
              Show {Math.min(300, spocRows.length - limit)} more
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function AfterView({
  D,
  toClients,
  toSpocs,
}: {
  D: PP;
  toClients: (f: CliFilter) => void;
  toSpocs: (f: SpocFilter) => void;
}) {
  const t = D.post.totals;
  const w = D.wa.totals;
  const mixL = [
    'Replied',
    'Clicked',
    'Opened only',
    'Delivered, not opened',
    'Sent, not delivered',
    'Not sent yet',
  ];
  const mxD = Math.max(1, ...D.post.daily.map(d => d.sent));
  const funnel: [string, number, Outcome | undefined][] = [
    ['Targeted', t.target, undefined],
    ['Sent', t.sent, 'sent'],
    ['Delivered', t.del, undefined],
    ['Opened', t.open, 'open'],
    ['Clicked', t.click, 'click'],
    ['Replied', t.rep, 'rep'],
    ['Meeting', t.meet, 'meet'],
  ];
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground">
        What happened — each recipient (campaign × SPOC × mail) counts once per outcome, main mail
        and all follow-ups · click a number for the clients behind it
      </p>
      <Tbl heads={['After the campaign', 'Recipients', 'Rate', 'Note']}>
        <tr>
          <td>Recipients mailed</td>
          <td>
            <N n={t.sent} on={() => toClients({ m: 'sent' })} />
          </td>
          <td>{ps(t.sent, t.target)} of targeted</td>
          <td />
        </tr>
        <tr>
          <td>Delivered</td>
          <td>{fmtNumber(t.del)}</td>
          <td>{ps(t.del, t.sent)} of sent</td>
          <td />
        </tr>
        <tr>
          <td>Opened</td>
          <td>
            <N n={t.open} on={() => toClients({ m: 'open' })} />
          </td>
          <td>{ps(t.open, t.del)} of delivered</td>
          <td />
        </tr>
        <tr>
          <td>Clicked</td>
          <td>
            <N n={t.click} on={() => toClients({ m: 'click' })} />
          </td>
          <td>{ps(t.click, t.del)} of delivered</td>
          <td />
        </tr>
        <tr>
          <td>Replied</td>
          <td>
            <N n={t.rep} on={() => toClients({ m: 'rep' })} />
          </td>
          <td>{ps(t.rep, t.del)} of delivered</td>
          <td />
        </tr>
        <tr>
          <td>Unsubscribed</td>
          <td>{fmtNumber(t.unsub)}</td>
          <td />
          <td>by campaign (Campaigns tab)</td>
        </tr>
        <tr>
          <td>Bounced / failed</td>
          <td>{fmtNumber(t.bounce)}</td>
          <td />
          <td>by campaign (Campaigns tab)</td>
        </tr>
        <tr>
          <td>Meetings after the campaign</td>
          <td>
            <N n={t.meet} on={() => toClients({ m: 'meet' })} />
          </td>
          <td />
          <td>{fmtNumber(D.post.proposals)} with a proposal</td>
        </tr>
      </Tbl>
      <div className="grid gap-2 md:grid-cols-2">
        <Card title="💬 WhatsApp — same clients, same dates">
          <Tbl heads={['WhatsApp', 'Count', 'Rate']}>
            <tr>
              <td>SPOCs messaged</td>
              <td>
                <N n={w.messaged} on={() => toSpocs({ wa: 'sent' })} />
              </td>
              <td>{ps(w.messaged, D.spocs.length)} of their SPOCs</td>
            </tr>
            <tr>
              <td>SPOCs not messaged</td>
              <td>
                <N n={D.spocs.length - w.messaged} on={() => toSpocs({ wa: 'none' })} />
              </td>
              <td />
            </tr>
            <tr>
              <td>Messages sent</td>
              <td>{fmtNumber(w.sent)}</td>
              <td>
                <N n={w.fail} on={() => toSpocs({ wa: 'fail' })} /> failed
              </td>
            </tr>
            <tr>
              <td>Delivered</td>
              <td>
                <N n={w.del} on={() => toSpocs({ wa: 'del' })} />
              </td>
              <td>{ps(w.del, w.sent)} of sent</td>
            </tr>
            <tr>
              <td>Read</td>
              <td>
                <N n={w.read} on={() => toSpocs({ wa: 'read' })} />
              </td>
              <td>{ps(w.read, w.del)} of delivered</td>
            </tr>
            <tr>
              <td>Replies</td>
              <td>
                <N n={w.rep} on={() => toSpocs({ wa: 'rep' })} />
              </td>
              <td>{fmtNumber(w.replied)} SPOC(s) replied</td>
            </tr>
          </Tbl>
        </Card>
        <Card title="💬 WhatsApp messages">
          <Tbl heads={['Message', 'First / last send', 'SPOCs', 'Sent', 'Failed', 'Replies']}>
            {D.wa.programmes.map(g => (
              <tr key={g.name}>
                <td>
                  <button
                    type="button"
                    className="text-left text-primary hover:underline"
                    onClick={() => toSpocs({ prog: g.name })}
                  >
                    {g.name}
                  </button>
                </td>
                <td className="whitespace-nowrap">
                  {(g.first ?? '').slice(0, 10)}
                  {g.last && g.last.slice(0, 10) !== (g.first ?? '').slice(0, 10)
                    ? ` → ${g.last.slice(0, 10)}`
                    : ''}
                </td>
                <td>{fmtNumber(g.spocs)}</td>
                <td>{fmtNumber(g.sent)}</td>
                <td>{fmtNumber(g.fail)}</td>
                <td>{fmtNumber(g.rep)}</td>
              </tr>
            ))}
          </Tbl>
        </Card>
        <Card title="Funnel">
          <Tbl heads={['Step', 'Recipients', '% of targeted', '']}>
            {funnel.map(([l, n, m]) => (
              <tr key={l}>
                <td>{l}</td>
                <td>
                  <N n={n} on={m ? () => toClients({ m }) : undefined} />
                </td>
                <td>{ps(n, t.target)}</td>
                <td>
                  <Bar v={n} max={t.target} />
                </td>
              </tr>
            ))}
          </Tbl>
        </Card>
        <Card title="Outcome mix — best result per recipient">
          <Tbl heads={['Outcome', 'Recipients', '%', '']}>
            {mixL.map((l, i) => (
              <tr key={l}>
                <td>{l}</td>
                <td>{fmtNumber(D.post.mix[i] ?? 0)}</td>
                <td>{ps(D.post.mix[i] ?? 0, t.target)}</td>
                <td>
                  <Bar v={D.post.mix[i] ?? 0} max={t.target} />
                </td>
              </tr>
            ))}
          </Tbl>
        </Card>
        <Card title="Main mail vs follow-ups">
          <Tbl heads={['Stage', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Open %', 'Click %']}>
            {D.post.stages.map(s => (
              <tr key={s.stage}>
                <td>{s.stage}</td>
                <td>{fmtNumber(s.sent)}</td>
                <td>{fmtNumber(s.del)}</td>
                <td>{fmtNumber(s.open)}</td>
                <td>{fmtNumber(s.click)}</td>
                <td>{ps(s.open, s.del)}</td>
                <td>{ps(s.click, s.del)}</td>
              </tr>
            ))}
          </Tbl>
        </Card>
        <Card title="Daily activity">
          <Tbl heads={['Date', 'Mails sent', '', 'Replies']}>
            {[...D.post.daily].reverse().map(d => (
              <tr key={d.date}>
                <td className="whitespace-nowrap">{d.date}</td>
                <td>{fmtNumber(d.sent)}</td>
                <td>
                  <Bar v={d.sent} max={mxD} />
                </td>
                <td>{fmtNumber(d.replies)}</td>
              </tr>
            ))}
          </Tbl>
        </Card>
      </div>
    </div>
  );
}
