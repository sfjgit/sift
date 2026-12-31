// File: PostCampaign.tsx
// Path: src/features/campaigns/PostCampaign.tsx
//
// H1 — CASPA's 📈 Post Campaign (view_spoc_csr_dashboard.php ppOpen / ppLoad / ppRender, the ✉️ Email channel's
// "postcamp" tab; GET /campaigns/post-analysis): pre / post analysis of the e-mail campaigns in a date range.
//   Before the campaign   who was targeted — campaigns, recipients, SPOCs, clients; by type, state, CSR category,
//                         designation, and the clients per financial band (for those who may see the figures)
//   After the campaign    what happened — sent → delivered → opened → clicked → replied, unsubscribed, bounced, meetings;
//                         💬 WhatsApp to the same clients in the same dates; funnel, outcome mix, main mail vs
//                         follow-ups, daily activity
//   Pre vs post           which audience responds — per business type / state / CSR category / designation / financial band
//   Campaigns · Clients · Clients & SPOCs   the rows behind the numbers (a number opens the clients / SPOCs behind it)
// Dates default to the last 30 days (CASPA); All time drops them. Follows the workspace's business unit, as CASPA
// analyses one customer type. A number opens the clients / SPOCs behind it, a stage's number its SPOCs in Mail
// Status, a SPOC's number that person's messages. Not in sift: bot clicks / actual opens.

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CONTROL, Field, PickPill } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/features/auth/usePermissions';
import { useMasters } from '@/hooks/queries';
import { api, toApiError } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CALL_STATUS_LABEL, type CallStatus } from '@/types/callPriority';
import { CampaignLink } from './CampaignDetail';
import { MessageLogDialog } from './MessageLog';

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
/** the client's band of IT expenses / paid-up / authorised capital */
type FinKey = 'itBand' | 'paidBand' | 'authBand';
const NO_FIGURE = 'Not available';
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
    /** null = this person may not see the figures */
    financial: {
      known: number;
      measures: { key: FinKey; label: string }[];
      bands: ({ label: string } & Partial<Record<FinKey, number>>)[];
    } | null;
  };
  post: {
    totals: Tot;
    proposals: number;
    mix: number[];
    stages: { stage: string; sent: number; del: number; open: number; click: number }[];
    daily: { date: string; sent: number; replies: number }[];
  };
  segments: Record<'type' | 'state' | 'category' | 'designation', ({ label: string } & Tot)[]> &
    Partial<Record<FinKey, ({ label: string } & Tot)[]>>;
  campaigns: ({
    id: string;
    name: string;
    date: string;
    category: string;
    status: string;
    createdBy: string;
  } & Tot)[];
  clients: ({
    id: string;
    name: string;
    type: string;
    state: string;
    category: string;
    csrSpent: string;
    spocsTargeted: number;
    campaigns: number;
    sent: number;
    del: number;
    open: number;
    click: number;
    rep: number;
    meet: number;
    last: string | null;
    waSpocs: number;
    waSent: number;
    waRep: number;
  } & Partial<Record<FinKey, string>>)[];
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
  ['type', 'Business unit'],
  ['state', 'State'],
  ['category', 'CSR category'],
  ['designation', 'Designation'],
  ['itBand', 'IT Expenses'],
  ['paidBand', 'Paid-up Capital'],
  ['authBand', 'Authorised Capital'],
];
const FIN_KEYS: FinKey[] = ['itBand', 'paidBand', 'authBand'];
const finLabel = (k: string | undefined) =>
  FIN_KEYS.includes(k as FinKey) ? `${SEGS.find(([s]) => s === k)![1]}: ` : '';
type Outcome = 'sent' | 'del' | 'open' | 'click' | 'rep' | 'meet';
type CliFilter = {
  m?: Outcome;
  dim?: 'type' | 'state' | 'category' | FinKey;
  val?: string;
  /** only clients with a financial figure */
  fin?: boolean;
};
type SpocFilter = {
  wa?: 'sent' | 'del' | 'read' | 'rep' | 'fail' | 'none';
  des?: string;
  prog?: string;
  client?: { id: string; name: string };
};
type CampFilter = 'unsub' | 'bounce' | '';
const OUT_LABEL: Record<Outcome, string> = {
  sent: 'mailed',
  del: 'delivered',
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
const callLabel = (v: string) => CALL_STATUS_LABEL[v as CallStatus] ?? (v || '-');
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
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
    <div data-card className="min-w-0 rounded-lg border p-2">
      <h4 className="mb-1 font-semibold">{title}</h4>
      {children}
    </div>
  );
}
/** a number that opens the rows behind it */
function N({ n, on, text }: { n: number; on?: () => void; text?: string }) {
  if (!n || !on) return <>{text ?? fmtNumber(n)}</>;
  return (
    <button type="button" className="text-blue-700 hover:underline dark:text-blue-400" onClick={on}>
      {text ?? fmtNumber(n)}
    </button>
  );
}

export function PostCampaignPane({
  params: hub,
  onStage,
}: {
  /** the workspace's list params — the business unit is what the analysis follows */
  params: Record<string, unknown>;
  /** a mail stage's number: show its SPOCs in Mail Status */
  onStage: (stage: string) => void;
}) {
  const last30 = () => ({ from: day(new Date(Date.now() - 30 * 864e5)), to: day(new Date()) });
  /** what is in the two boxes; Apply makes it the range. Empty = all time. */
  const [draft, setDraft] = useState(last30);
  const [range, setRange] = useState(last30);
  const [camp, setCamp] = useState('');
  const [tab, setTab] = useState<PTab>('after');
  const [seg, setSeg] = useState<keyof PP['segments']>('type');
  const [cf, setCf] = useState<CliFilter>({});
  const [sf, setSf] = useState<SpocFilter>({});
  const [ccm, setCcm] = useState<CampFilter>('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(300);
  const [full, setFull] = useState(false);
  const [log, setLog] = useState<{ id: string; name: string; tab: 'EMAIL' | 'WHATSAPP' } | null>(
    null
  );
  const { can } = usePermissions();
  const box = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const bu = Array.isArray(hub.businessUnitId)
    ? hub.businessUnitId.join(',')
    : String(hub.businessUnitId ?? '');
  const bus = useMasters('business-units').data ?? [];
  const buName = bus
    .filter(b => bu.split(',').includes(b.id))
    .map(b => b.name)
    .join(', ');
  const badRange = !!draft.from && !!draft.to && draft.from > draft.to;
  const apply = (d: { from: string; to: string }) => {
    setDraft(d);
    setRange(d);
    setCamp('');
    setCf({});
    setLimit(300);
  };
  const params = useMemo(
    () => ({
      from: range.from || '2000-01-01',
      to: range.to || '2100-01-01',
      ...(camp && { campaign: camp }),
      ...(bu && { businessUnitId: bu }),
    }),
    [range, camp, bu]
  );

  // Esc leaves the full screen — before the pop-up around it hears the key and closes itself
  useEffect(() => {
    if (!full) return;
    const h = (e: KeyboardEvent) => {
      const inner = document.activeElement?.closest('[role=dialog]');
      if (e.key !== 'Escape' || (inner && !inner.contains(box.current))) return;
      e.stopPropagation();
      setFull(false);
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [full]);

  const r = useQuery({
    queryKey: ['campaigns', 'post-analysis', params],
    queryFn: () => api.get<PP>('/campaigns/post-analysis', params),
  });
  const D = r.data && !r.data.empty ? r.data : null;
  const toClients = (f: CliFilter) => (setCf(f), setQ(''), setLimit(300), setTab('clients'));
  const toSpocs = (f: SpocFilter) => (setSf(f), setQ(''), setLimit(300), setTab('details'));
  /** one campaign's number: the analysis for that campaign alone, its clients */
  const toCampaign = (id: string, m?: Outcome) => (setCamp(id), toClients({ m }));
  /** one day's number: the analysis for that day alone, its clients */
  const toDay = (d: string, m?: Outcome) => (apply({ from: d, to: d }), toClients({ m }));
  const campName = r.data?.campaignList.find(c => c.id === camp)?.name;

  const download = () => {
    if (!D) return;
    let out: unknown[][] = [];
    // the lists page on screen; the file has every row the filters leave
    const list = (heads: string[], rows: unknown[][]) => [heads, ...rows];
    if (tab === 'details')
      out = list(
        // prettier-ignore
        ['Client', 'CSR Spent Category', 'CSR Spent (Latest FY)', 'State', 'SPOC', 'Designation', 'Email', 'Mobile', 'Location', 'Call status', 'Mails', 'Campaigns', 'Last campaign', 'Campaign names', 'WhatsApp sent', 'WA delivered', 'WA read', 'WA failed', 'WA replies', 'Last WhatsApp', 'WhatsApp campaigns'],
        // prettier-ignore
        spocRows.map(x => [x.client, x.category, x.csrSpent, x.state, x.name, x.designation, x.email, x.mobile, x.location, callLabel(x.callStatus), x.mails, x.campaigns, x.last, x.campaignNames, x.waSent, x.waDel, x.waRead, x.waFail, x.waRep, x.waLast?.slice(0, 10), x.waProgs])
      );
    else if (tab === 'clients')
      out = list(
        // prettier-ignore
        ['Client', 'Type', 'State', 'CSR Spent Category', 'CSR Spent (Latest FY)', 'SPOCs targeted', 'Campaigns', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Replied', 'Meetings', 'Last sent', 'WA SPOCs', 'WA sent', 'WA replies'],
        // prettier-ignore
        clientRows.map(x => [x.name, x.type, x.state, x.category, x.csrSpent, x.spocsTargeted, x.campaigns, x.sent, x.del, x.open, x.click, x.rep, x.meet, x.last, x.waSpocs, x.waSent, x.waRep])
      );
    else
      // Before / After / Pre vs post / Campaigns: every table on the tab, one after another
      bodyRef.current?.querySelectorAll('table').forEach(t => {
        const title = t.closest('[data-card]')?.querySelector('h4')?.textContent;
        if (out.length) out.push([]);
        if (title) out.push([title]);
        t.querySelectorAll('tr').forEach(tr =>
          out.push([...tr.cells].map(c => c.textContent?.trim()))
        );
      });
    const text = '\ufeff' + out.map(l => l.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const name = TABS.find(([k]) => k === tab)![1].replace(/[^A-Za-z0-9]+/g, '_');
    a.download = `Post_campaign_${name}_${range.from || 'all'}_${range.to || 'time'}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const clientRows = (() => {
    if (!D) return [];
    const ql = q.trim().toLowerCase();
    return D.clients.filter(
      c =>
        (!cf.m || c[cf.m] > 0) &&
        (!cf.dim || c[cf.dim] === cf.val) &&
        (!cf.fin || FIN_KEYS.some(k => c[k] && c[k] !== NO_FIGURE)) &&
        (!ql || `${c.name} ${c.state} ${c.category} ${c.type}`.toLowerCase().includes(ql))
    );
  })();
  const spocRows = (() => {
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
        (!sf.client || s.clientId === sf.client.id) &&
        (!sf.des || (s.designation.trim() || 'Not given') === sf.des) &&
        (!sf.prog || s.waProgs.split(', ').includes(sf.prog)) &&
        (!ql ||
          `${s.client} ${s.name} ${s.email} ${s.designation} ${s.state}`.toLowerCase().includes(ql))
    );
  })();
  const camps = (D?.campaigns ?? []).filter(c => !ccm || c[ccm] > 0);
  const segRows = D?.segments[seg] ?? [];
  const mxRep = Math.max(0.0001, ...segRows.map(x => (x.del ? x.rep / x.del : 0)));
  const count: Record<PTab, number | undefined> = D
    ? {
        before: D.pre.clients,
        after: D.post.totals.sent,
        prepost: segRows.length,
        camps: D.campaigns.length,
        clients: D.clients.length,
        details: D.spocs.length,
      }
    : ({} as Record<PTab, undefined>);

  return (
    <div
      ref={box}
      className={cn('space-y-2.5 text-xs', full && 'fixed inset-0 z-50 overflow-auto bg-card p-4')}
    >
      <div className="flex flex-wrap items-end gap-2.5">
        <Field label="From">
          <input
            type="date"
            className={CONTROL}
            value={draft.from}
            onChange={e => setDraft(d => ({ ...d, from: e.target.value }))}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={CONTROL}
            value={draft.to}
            onChange={e => setDraft(d => ({ ...d, to: e.target.value }))}
          />
        </Field>
        <Field label="Campaign" className="w-80">
          <select
            className={CONTROL}
            value={camp}
            title="One campaign, or all campaigns in the dates"
            onChange={e => (setCamp(e.target.value), setCf({}))}
          >
            <option value="">All campaigns in these dates</option>
            {(r.data?.campaignList ?? []).map(c => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.date}
              </option>
            ))}
          </select>
        </Field>
        <Button
          size="sm"
          className="h-9 bg-blue-700 px-4 text-white hover:bg-blue-800"
          disabled={badRange}
          title={badRange ? 'From is after To' : undefined}
          onClick={() => apply(draft)}
        >
          Apply
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-9"
          title="All campaigns, all dates"
          onClick={() => apply({ from: '', to: '' })}
        >
          All time
        </Button>
        {buName && (
          <span
            title="The workspace's business unit"
            className="mb-1.5 rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold text-violet-700 dark:text-violet-300"
          >
            {buName}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          {can('spocs.export') && (
            <Button
              size="sm"
              className="h-9 bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={!D}
              title="Download what this tab shows (all rows) for Excel"
              onClick={download}
            >
              📥 Excel
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-9" onClick={() => void r.refetch()}>
            ↻ Reload
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9"
            title="Show the analysis full screen (Esc to leave)"
            onClick={() => setFull(v => !v)}
          >
            ⛶ {full ? 'Leave full screen' : 'Full screen'}
          </Button>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([k, l]) => (
          <PickPill
            key={k}
            on={tab === k}
            onClick={() => (setTab(k), setCcm(''))}
            count={{ n: r.data?.empty ? 0 : count[k], failed: r.isError }}
          >
            {l}
          </PickPill>
        ))}
        {r.isFetching && (
          <span className="text-muted-foreground">Working out the campaign analysis…</span>
        )}
      </div>
      {r.isError && <p className="text-destructive">{toApiError(r.error).message}</p>}
      {r.data?.empty && (
        <p className="py-6 text-center text-muted-foreground">
          No campaign activity for these dates and this business unit.
        </p>
      )}
      {D?.truncated && (
        <p className="text-amber-700">
          Very many recipients: the first 60,000 are counted. Narrow the dates.
        </p>
      )}

      <div ref={bodyRef}>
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
                <td>
                  <N n={D.pre.recipients} on={() => toClients({})} />
                </td>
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
              {D.pre.financial && (
                <tr>
                  <td>Clients with financials</td>
                  <td>
                    <N n={D.pre.financial.known} on={() => toClients({ fin: true })} />
                  </td>
                  <td>{ps(D.pre.financial.known, D.pre.clients)} of clients</td>
                </tr>
              )}
            </Tbl>
            <div className="grid gap-2 md:grid-cols-2">
              {(
                [
                  ['Clients by business unit', D.pre.byType, 'type'],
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
              {D.pre.financial && (
                <Card title="Financial profile - clients per band">
                  <Tbl heads={['Band', ...D.pre.financial.measures.map(m => m.label)]}>
                    {D.pre.financial.bands.map(b => (
                      <tr key={b.label}>
                        <td>{b.label}</td>
                        {D.pre.financial!.measures.map(m => (
                          <td key={m.key}>
                            <N
                              n={b[m.key] ?? 0}
                              on={() => toClients({ dim: m.key, val: b.label })}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Tbl>
                </Card>
              )}
            </div>
          </div>
        )}

        {D && tab === 'after' && (
          <AfterView
            D={D}
            toClients={toClients}
            toSpocs={toSpocs}
            toDay={toDay}
            onStage={onStage}
            toCamps={m => (setTab('camps'), setCcm(m))}
          />
        )}

        {D && tab === 'prepost' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {SEGS.filter(([k]) => D.segments[k]).map(([k, l]) => (
                <PickPill key={k} on={seg === k} onClick={() => setSeg(k)}>
                  {l}
                </PickPill>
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
              {segRows.map(x => {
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
                    <td>
                      <N n={x.sent} on={() => go('sent')} />
                    </td>
                    <td>
                      <N n={x.del} on={() => go('del')} />
                    </td>
                    <td>
                      <N n={x.open} on={() => go('open')} text={ps(x.open, x.del)} />
                    </td>
                    <td>
                      <N n={x.click} on={() => go('click')} text={ps(x.click, x.del)} />
                    </td>
                    <td>
                      <N n={x.rep} on={() => go('rep')} />
                    </td>
                    <td className="whitespace-nowrap">
                      {ps(x.rep, x.del)} <Bar v={x.del ? x.rep / x.del : 0} max={mxRep} />
                    </td>
                    <td>{fmtNumber(x.unsub)}</td>
                    <td>
                      <N n={x.meet} on={() => go('meet')} />
                    </td>
                  </tr>
                );
              })}
            </Tbl>
          </div>
        )}

        {D && tab === 'camps' && (
          <div className="space-y-2">
            <p className="text-muted-foreground">
              {ccm ? (
                <>
                  Showing campaigns with{' '}
                  <b>{ccm === 'unsub' ? 'unsubscribes' : 'bounced / failed mails'}</b> ·{' '}
                  <button
                    type="button"
                    className="text-blue-700 hover:underline dark:text-blue-400"
                    onClick={() => setCcm('')}
                  >
                    show all campaigns
                  </button>
                </>
              ) : (
                <>
                  {fmtNumber(camps.length)} campaign(s) · click a number for that campaign&apos;s
                  clients
                </>
              )}
            </p>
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
              {camps.map(c => (
                <tr key={c.id}>
                  <td>
                    <CampaignLink
                      id={c.id}
                      name={c.name}
                      className="text-left font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    />
                  </td>
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      className="text-blue-700 hover:underline dark:text-blue-400"
                      title="Everything sent that day"
                      onClick={() => toDay(c.date)}
                    >
                      {c.date}
                    </button>
                  </td>
                  <td>{c.category || '-'}</td>
                  <td>{c.status.charAt(0) + c.status.slice(1).toLowerCase()}</td>
                  <td>{c.createdBy}</td>
                  <td>
                    <N n={c.target} on={() => toCampaign(c.id)} />
                  </td>
                  <td>
                    <N n={c.sent} on={() => toCampaign(c.id, 'sent')} />
                  </td>
                  <td>
                    <N n={c.del} on={() => toCampaign(c.id, 'del')} />
                  </td>
                  <td>
                    <N n={c.open} on={() => toCampaign(c.id, 'open')} text={ps(c.open, c.del)} />
                  </td>
                  <td>
                    <N n={c.click} on={() => toCampaign(c.id, 'click')} text={ps(c.click, c.del)} />
                  </td>
                  <td>
                    <N n={c.rep} on={() => toCampaign(c.id, 'rep')} />
                  </td>
                  <td>{ps(c.rep, c.del)}</td>
                  <td>{fmtNumber(c.unsub)}</td>
                  <td>{fmtNumber(c.bounce)}</td>
                  <td>
                    <N n={c.meet} on={() => toCampaign(c.id, 'meet')} />
                  </td>
                </tr>
              ))}
              {(() => {
                const T = camps.reduce(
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
                    <td>Total ({fmtNumber(camps.length)} campaigns)</td>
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
          </div>
        )}

        {D && tab === 'clients' && (
          <div className="space-y-1">
            {(cf.m || cf.dim || cf.fin || camp) && (
              <p>
                Showing clients {cf.m && <b>{OUT_LABEL[cf.m]}</b>}
                {camp && (
                  <>
                    {' '}
                    · campaign <b>{campName ?? '…'}</b>
                  </>
                )}
                {cf.dim && (
                  <>
                    {' '}
                    ·{' '}
                    <b>
                      {finLabel(cf.dim)}
                      {cf.val}
                    </b>
                  </>
                )}
                {cf.fin && <b>with financials</b>} ·{' '}
                <button
                  type="button"
                  className="text-blue-700 hover:underline dark:text-blue-400"
                  onClick={() => (setCf({}), setCamp(''))}
                >
                  show all clients
                </button>
              </p>
            )}
            <div className="flex items-center gap-2">
              <input
                type="search"
                className={cn(CONTROL, 'w-80')}
                placeholder="Search client, state, category…"
                value={q}
                onChange={e => (setQ(e.target.value), setLimit(300))}
              />
              <span className="text-muted-foreground">
                {fmtNumber(clientRows.length)} client(s)
              </span>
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
                'Delivered',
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
                    <Link
                      className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      href={`/clients/${c.id}`}
                    >
                      {c.name}
                    </Link>
                  </td>
                  <td>{c.type}</td>
                  <td>{c.state}</td>
                  <td>{c.category}</td>
                  <td>{c.csrSpent ? <b>{c.csrSpent}</b> : '—'}</td>
                  {(
                    ['spocsTargeted', 'campaigns', 'sent', 'del', 'open', 'click', 'rep'] as const
                  ).map(k => (
                    <td key={k}>
                      <N n={c[k]} on={() => toSpocs({ client: { id: c.id, name: c.name } })} />
                    </td>
                  ))}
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
            {(sf.wa || sf.des || sf.prog || sf.client) && (
              <p>
                Showing SPOCs {sf.wa && <b>{WA_LABEL[sf.wa]}</b>}
                {sf.client && (
                  <>
                    {' '}
                    of <b>{sf.client.name}</b>
                  </>
                )}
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
                  className="text-blue-700 hover:underline dark:text-blue-400"
                  onClick={() => setSf({})}
                >
                  show all SPOCs
                </button>
              </p>
            )}
            <div className="flex items-center gap-2">
              <input
                type="search"
                className={cn(CONTROL, 'w-80')}
                placeholder="Search client, SPOC, email, designation…"
                value={q}
                onChange={e => (setQ(e.target.value), setLimit(300))}
              />
              <span className="text-muted-foreground">
                {fmtNumber(spocRows.length)} SPOC(s) of{' '}
                {fmtNumber(new Set(spocRows.map(s => s.clientId)).size)} client(s) · mails /
                campaigns = in the dates above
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
                    <Link
                      className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      href={`/clients/${s.clientId}`}
                    >
                      {s.client}
                    </Link>
                  </td>
                  <td>{s.category}</td>
                  <td>{s.csrSpent || '—'}</td>
                  <td>{s.state || '-'}</td>
                  <td>
                    <Link
                      className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
                      href={`/spocs/${s.id}`}
                    >
                      {s.name || '-'}
                    </Link>
                  </td>
                  <td>{s.designation || '-'}</td>
                  <td>{s.email || '-'}</td>
                  <td>{s.mobile || '-'}</td>
                  <td>{s.location || '-'}</td>
                  <td>{callLabel(s.callStatus)}</td>
                  <td>
                    <N n={s.mails} on={() => setLog({ id: s.id, name: s.name, tab: 'EMAIL' })} />
                  </td>
                  <td>
                    <N
                      n={s.campaigns}
                      on={() => setLog({ id: s.id, name: s.name, tab: 'EMAIL' })}
                    />
                  </td>
                  <td className="whitespace-nowrap">{s.last ?? '-'}</td>
                  <td className="min-w-40">{s.campaignNames}</td>
                  <td>
                    <N
                      n={s.waSent}
                      on={() => setLog({ id: s.id, name: s.name, tab: 'WHATSAPP' })}
                    />
                    {s.waFail > 0 && (
                      <div className="text-[10px] text-destructive">{s.waFail} failed</div>
                    )}
                  </td>
                  {([s.waDel, s.waRead, s.waRep] as const).map((n, i) => (
                    <td key={i}>
                      <N n={n} on={() => setLog({ id: s.id, name: s.name, tab: 'WHATSAPP' })} />
                    </td>
                  ))}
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
      {log && (
        <MessageLogDialog
          spocId={log.id}
          spocName={log.name}
          initialTab={log.tab}
          onClose={() => setLog(null)}
        />
      )}
    </div>
  );
}

function AfterView({
  D,
  toClients,
  toSpocs,
  toDay,
  onStage,
  toCamps,
}: {
  D: PP;
  toClients: (f: CliFilter) => void;
  toSpocs: (f: SpocFilter) => void;
  toDay: (day: string, m?: Outcome) => void;
  onStage: (stage: string) => void;
  toCamps: (m: CampFilter) => void;
}) {
  const t = D.post.totals;
  const w = D.wa.totals;
  const mixL: [string, Outcome | undefined][] = [
    ['Replied', 'rep'],
    ['Clicked', 'click'],
    ['Opened only', 'open'],
    ['Delivered, not opened', 'del'],
    ['Sent, not delivered', 'sent'],
    ['Not sent yet', undefined],
  ];
  const mxD = Math.max(1, ...D.post.daily.map(d => d.sent));
  const funnel: [string, number, Outcome | undefined][] = [
    ['Targeted', t.target, undefined],
    ['Sent', t.sent, 'sent'],
    ['Delivered', t.del, 'del'],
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
          <td>
            <N n={t.del} on={() => toClients({ m: 'del' })} />
          </td>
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
          <td>
            <N n={t.unsub} on={() => toCamps('unsub')} />
          </td>
          <td />
          <td>by campaign</td>
        </tr>
        <tr>
          <td>Bounced / failed</td>
          <td>
            <N n={t.bounce} on={() => toCamps('bounce')} />
          </td>
          <td />
          <td>by campaign</td>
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
              <td>
                <N n={w.sent} on={() => toSpocs({ wa: 'sent' })} />
              </td>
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
        <Card title="💬 WhatsApp campaigns">
          <Tbl
            heads={['WhatsApp campaign', 'First / last send', 'SPOCs', 'Sent', 'Failed', 'Replies']}
          >
            {D.wa.programmes.map(g => (
              <tr key={g.name}>
                <td>
                  <button
                    type="button"
                    className="text-left text-blue-700 hover:underline dark:text-blue-400"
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
                  <N n={n} on={() => toClients({ m })} />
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
            {mixL.map(([l, m], i) => (
              <tr key={l}>
                <td>{l}</td>
                <td>
                  <N n={D.post.mix[i] ?? 0} on={() => toClients({ m })} />
                </td>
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
            {D.post.stages.map((s, i) => (
              <tr key={s.stage}>
                <td>{s.stage}</td>
                {([s.sent, s.del, s.open, s.click] as const).map((n, j) => (
                  <td key={j} title="Open the SPOCs in Mail Status">
                    <N n={n} on={() => onStage(`s${i}`)} />
                  </td>
                ))}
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
                <td title="Open the campaigns dated this day and their clients">
                  <N n={d.sent} on={() => toDay(d.date, 'sent')} />
                </td>
                <td>
                  <Bar v={d.sent} max={mxD} />
                </td>
                <td title="Open the campaigns dated this day and their clients">
                  <N n={d.replies} on={() => toDay(d.date, 'rep')} />
                </td>
              </tr>
            ))}
          </Tbl>
        </Card>
      </div>
    </div>
  );
}
