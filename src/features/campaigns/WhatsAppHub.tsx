// File: WhatsAppHub.tsx
// Path: src/features/campaigns/WhatsAppHub.tsx
//
// The 📣 Campaigns hub's 💬 WhatsApp channel (CASPA view_spoc_csr_dashboard.php WhatsApp tabs).
//   WhatsApp Status (G1)   every SPOC in the filters with a WhatsApp mobile is in one Contact Stage — fresh / sent /
//                          delivered / read / replied / failed (by SPOC or same mobile) — plus the coverage tabs
//                          (clients · SPOCs · done = nobody fresh left · not done) and the list behind each chip,
//                          with Calendly bookings matched by mobile.
// sift never sends: WhatsApp messages are queued for n8n (💬 in the roster, /whatsapp).

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Count, PickPill, SegSwitch } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { api, toApiError } from '@/lib/api/client';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MessageLogDialog } from './MessageLog';

export const WA_STAGES = ['fresh', 'sent', 'delivered', 'read', 'replied', 'failed'] as const;
export type WaStage = (typeof WA_STAGES)[number];
/** CASPA WC_STAGES: label, icon, colour dot, hover text */
export const WA_STAGE_INFO: Record<
  WaStage,
  { label: string; icon: string; dot: string; tip: string }
> = {
  fresh: {
    label: 'Never messaged',
    icon: '○',
    dot: '#94a3b8',
    tip: 'No WhatsApp message has been sent or tried on this number yet',
  },
  sent: {
    label: 'Sent · no report',
    icon: '✓',
    dot: '#d39a4a',
    tip: 'Sent; WhatsApp has not reported delivery yet',
  },
  delivered: {
    label: 'Delivered · not read',
    icon: '✓✓',
    dot: '#2aa876',
    tip: 'Delivered, not read yet',
  },
  read: { label: 'Read · no reply', icon: '✓✓', dot: '#3d97cf', tip: 'Read, no reply yet' },
  replied: { label: 'Replied', icon: '↩', dot: '#8a72d1', tip: 'Replied to one of our messages' },
  failed: { label: 'Not delivered', icon: '!', dot: '#d9677c', tip: 'Only failed attempts so far' },
};
export const WA_STAGE_LABEL = Object.fromEntries(
  WA_STAGES.map(k => [k, WA_STAGE_INFO[k].label])
) as Record<WaStage, string>;

interface Counts {
  stages: Record<WaStage, number>;
  coverage: { institutes: number; spocs: number; done: number; notdone: number };
}
export interface WaSpocRow {
  id: string;
  clientId: string;
  institute: string;
  instType: string;
  district: string;
  instState: string;
  category: string;
  name: string;
  designation: string;
  mobile: string;
  sState: string;
  spocBy: string;
  stage: WaStage;
  nSent: number;
  nFailed: number;
  lastAt: string | null;
  meet: number;
  meetC: number;
  meetAt: string | null;
  meetEv: string | null;
  /** SL13 — false: office / company / shared number on a KaaS / TaaS / OEM SPOC, WhatsApp refuses it */
  personal?: boolean;
  /** the SPOC's service-line code (SL12 ranking) */
  sl?: string | null;
}
interface WaClientRow {
  cid: string;
  institute: string;
  instType: string;
  district: string;
  instState: string;
  category: string;
  n: number;
  fresh: number;
  messaged: number;
  delivered: number;
  replied: number;
  failed: number;
}
interface WaList<T> {
  which: string;
  page: number;
  cap: number;
  truncated: boolean;
  rows: T[];
}

export const cleanParams = (p: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(p).filter(
      ([k, v]) =>
        !['page', 'limit', 'sortBy', 'sortDir', 'waSt', 'waM', 'waDf', 'waDt'].includes(k) &&
        v !== undefined &&
        v !== '' &&
        !(Array.isArray(v) && !v.length)
    )
  );

export type WaCover = 'institutes' | 'spocs' | 'done' | 'notdone';
const COVERAGE: [WaCover, string, string][] = [
  [
    'institutes',
    'Total Clients',
    'Clients with at least one SPOC that has a mobile, in the current filters & your scope',
  ],
  ['spocs', 'Total SPOCs', 'SPOCs with a WhatsApp mobile, in the current filters & your scope'],
  [
    'done',
    'Done Clients',
    'Clients where every SPOC with a mobile has been messaged on WhatsApp at least once',
  ],
  [
    'notdone',
    'Not Done Clients',
    'Clients that still have at least one SPOC never messaged on WhatsApp',
  ],
];

const waParams = (params: Record<string, unknown>, own: boolean) => ({
  ...cleanParams(params),
  ...(own && { own: '1' }),
});
const useWaCounts = (p: Record<string, unknown>) =>
  useQuery({
    queryKey: ['wa-camp', 'counts', p],
    queryFn: () => api.get<Counts>('/spocs/wa-camp/counts', p),
  });

/** CASPA #wxStrip: whose contacts, and the WhatsApp coverage — above Status, Create Campaign and Templates */
export function WaCoverageStrip({
  params,
  own,
  onOwn,
  active,
  onPick,
}: {
  params: Record<string, unknown>;
  own: boolean;
  onOwn: (own: boolean) => void;
  active: WaCover | null;
  onPick: (w: WaCover) => void;
}) {
  const p = useMemo(() => waParams(params, own), [params, own]);
  const counts = useWaCounts(p);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegSwitch
        value={own ? 'own' : ''}
        onChange={v => onOwn(v === 'own')}
        options={[
          ['', 'All in my scope'],
          ['own', 'Only mine'],
        ]}
        title="Whose contacts the WhatsApp tabs list"
      />
      <span className="ml-auto text-[11px] font-bold tracking-wider uppercase">
        WhatsApp coverage
      </span>
      {COVERAGE.map(([w, label, tip]) => (
        <button
          key={w}
          type="button"
          title={tip}
          aria-pressed={active === w}
          onClick={() => onPick(w)}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold',
            active === w ? 'border-teal-700 bg-teal-700 text-white' : 'hover:bg-muted'
          )}
        >
          {label}
          <Count
            n={counts.data?.coverage[w]}
            failed={counts.isError}
            tone={active === w ? 'on' : w === 'done' ? 'good' : w === 'notdone' ? 'bad' : undefined}
          />
        </button>
      ))}
    </div>
  );
}

/** onCreate: CASPA "📣 Create a campaign for these" — opens WA Create Campaign on this Contact Stage */
export function WaStatusPane({
  params,
  own,
  cover = null,
  onCreate,
  meetOnly = false,
}: {
  params: Record<string, unknown>;
  own: boolean;
  /** a coverage number is open: its clients (or every SPOC) instead of the stages */
  cover?: WaCover | null;
  onCreate?: (stage: WaStage | 'all', client?: string) => void;
  /** G8 📅 Calendly Meetings tab: open on the SPOCs who booked a Calendly meeting */
  meetOnly?: boolean;
}) {
  const [pick, setPick] = useState<{ stage: WaStage | 'all'; meet: boolean }>(
    meetOnly ? { stage: 'all', meet: true } : { stage: 'fresh', meet: false }
  );
  const [page, setPage] = useState(1);
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const p = useMemo(() => waParams(params, own), [params, own]);
  const [seenP, setSeenP] = useState(p);
  if (seenP !== p) {
    setSeenP(p); // another scope or filter: back to its first page
    setPage(1);
  }
  const counts = useWaCounts(p);
  const clients = cover && cover !== 'spocs' ? cover : null;
  const { stage, meet } = cover === 'spocs' ? { stage: 'all' as const, meet: false } : pick;
  const lp = {
    ...p,
    page,
    ...(clients
      ? { which: clients }
      : { which: 'spocs', stage: meet ? 'all' : stage, ...(meet && { meet: '1' }) }),
  };
  const list = useQuery({
    queryKey: ['wa-camp', 'list', lp],
    queryFn: () => api.get<WaList<WaSpocRow | WaClientRow>>('/spocs/wa-camp/list', lp),
  });
  const go = (st: WaStage | 'all', m = false) => {
    setPick({ stage: st, meet: m });
    setPage(1);
  };
  const c = counts.data;
  const total = stage === 'all' ? (c?.coverage.spocs ?? 0) : (c?.stages[stage] ?? 0);
  const n = (v: number | undefined) => ({ n: v, failed: counts.isError });
  const dot = (color: string) => (
    <span className="inline-block size-2 rounded-full" style={{ background: color }} />
  );
  const rows = list.data?.rows ?? [];
  return (
    <div className="space-y-2">
      {!cover && (
        <div className="flex flex-wrap items-center gap-2">
          <PickPill
            on={stage === 'all' && !meet}
            title="Every SPOC with a WhatsApp mobile, whatever their result - e.g. to message people again for a different programme"
            count={n(c?.coverage.spocs)}
            onClick={() => go('all')}
          >
            {dot('#0f766e')}All contacts
          </PickPill>
          {WA_STAGES.map(s => (
            <PickPill
              key={s}
              on={stage === s && !meet}
              title={WA_STAGE_INFO[s].tip}
              count={n(c?.stages[s])}
              onClick={() => go(s)}
            >
              {dot(WA_STAGE_INFO[s].dot)}
              {WA_STAGE_INFO[s].label}
            </PickPill>
          ))}
          <PickPill
            on={meet}
            title="Only SPOCs who booked a Calendly meeting"
            onClick={() => go('all', true)}
          >
            {dot('#2563eb')}📅 Calendly meetings
          </PickPill>
        </div>
      )}
      <div className="flex min-h-8 flex-wrap items-center gap-3">
        {clients
          ? list.data && (
              <span>
                {COVERAGE.find(([w]) => w === clients)![1]}:{' '}
                <b>{fmtNumber(c?.coverage[clients] ?? rows.length)}</b> · click a client to list its
                SPOCs in WA Create Campaign
              </span>
            )
          : list.data && (
              <span>
                {meet
                  ? 'SPOCs with a Calendly booking'
                  : `${stage === 'all' ? 'All' : WA_STAGE_INFO[stage].label} SPOCs`}
                : <b>{fmtNumber(rows.length)}</b>
                {list.data.truncated && !meet && ` (of ${fmtNumber(total)} — next page below)`} ·
                click a WhatsApp result for the history
              </span>
            )}
        {!clients && !meet && onCreate && !!rows.length && (
          <Button
            size="sm"
            variant="outline"
            title="Open WA Create Campaign with this Contact Stage"
            onClick={() => onCreate(stage)}
          >
            📣 Create a campaign for these
          </Button>
        )}
        <span
          className="ml-auto cursor-help text-muted-foreground underline decoration-dotted"
          title="Only SPOCs with a 10-digit mobile in Mobile 1 count. A SPOC is in the stage of the best result any message to them (or to the same mobile) had. The dashboard's own WhatsApp filter is not used here."
        >
          ℹ How SPOCs are counted
        </span>
      </div>
      {counts.isError && <p className="text-destructive">{toApiError(counts.error).message}</p>}
      {list.isError && <p className="text-destructive">{toApiError(list.error).message}</p>}
      <div className="crm-box crm-scroll max-h-[60vh]">
        {clients ? (
          <ClientTable
            rows={rows as WaClientRow[]}
            loading={list.isLoading}
            // CASPA: a client clicked → its SPOCs in Create Campaign (Not done → the never-messaged ones)
            {...(onCreate && {
              onPick: (name: string) => onCreate(clients === 'notdone' ? 'fresh' : 'all', name),
            })}
          />
        ) : (
          <SpocTable
            rows={rows as WaSpocRow[]}
            loading={list.isLoading}
            onHistory={r => setHist({ id: r.id, name: r.name })}
          />
        )}
      </div>
      <WaPager
        page={page}
        more={!!list.data?.truncated}
        note={`Page ${page} · ${fmtNumber(list.data?.cap ?? 0)} a page`}
        onPage={setPage}
      />
      {hist && (
        <MessageLogDialog
          spocId={hist.id}
          spocName={hist.name}
          initialTab="WHATSAPP"
          onClose={() => setHist(null)}
        />
      )}
    </div>
  );
}

/** ← Previous / Next → under a WhatsApp list; hidden when everything fits on one page */
export function WaPager({
  page,
  more,
  note,
  onPage,
}: {
  page: number;
  more: boolean;
  note: string;
  onPage: (p: number) => void;
}) {
  if (page === 1 && !more) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
      {note}
      <span className="ml-auto flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          ← Previous
        </Button>
        <Button size="sm" variant="outline" disabled={!more} onClick={() => onPage(page + 1)}>
          Next →
        </Button>
      </span>
    </div>
  );
}

/** click a header to sort (CASPA campTable); a second click turns the order round */
function useSort<T>(rows: T[], cols: Record<string, (r: T) => string | number>) {
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const view = useMemo(() => {
    if (!sort || !cols[sort.k]) return rows;
    const f = cols[sort.k];
    return [...rows].sort((a, b) => {
      const x = f(a),
        y = f(b);
      const r =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
      return r * sort.dir;
    });
  }, [rows, sort, cols]);
  const th = (k: string, label: string, cls = '') => (
    <th
      className={`cursor-pointer select-none ${cls}`}
      title={`Sort by ${label}`}
      onClick={() => setSort(s => (s?.k === k ? { k, dir: s.dir === 1 ? -1 : 1 } : { k, dir: 1 }))}
    >
      {label}
      {sort?.k === k && (sort.dir === 1 ? ' ▲' : ' ▼')}
    </th>
  );
  return { view, th };
}

const SPOC_SORT: Record<string, (r: WaSpocRow) => string | number> = {
  inst: r => r.institute || '~',
  cat: r => r.category,
  name: r => r.name,
  des: r => r.designation,
  sby: r => r.spocBy || '~',
  mob: r => r.mobile,
  wa: r => (r.lastAt ? Date.parse(r.lastAt) : 0),
  cal: r => r.meet,
};

export function SpocTable({
  rows,
  loading,
  pick,
  onHistory,
  shared,
}: {
  rows: WaSpocRow[];
  loading: boolean;
  pick?: { selected: Set<string>; toggle: (id: string) => void; all: (on: boolean) => void };
  onHistory?: (r: WaSpocRow) => void;
  /** mobile → how many listed SPOC rows share it (CASPA "shared ×N": one message per mobile) */
  shared?: Map<string, number>;
}) {
  const { view, th } = useSort(rows, SPOC_SORT);
  return (
    <table className="crm-sheet">
      <thead className="sticky top-0 z-10">
        <tr>
          {pick && (
            <th className="w-6">
              <input
                type="checkbox"
                checked={!!rows.length && rows.every(r => pick.selected.has(r.id))}
                onChange={e => pick.all(e.target.checked)}
              />
            </th>
          )}
          <th className="w-8">#</th>
          {th('inst', 'Client')}
          {th('cat', 'Category')}
          {th('name', 'SPOC Name')}
          {th('des', 'Designation')}
          {th('sby', 'SPOC By')}
          {th('mob', 'Mobile')}
          {th('wa', 'WhatsApp')}
          {th('cal', 'Calendly meetings')}
        </tr>
      </thead>
      <tbody>
        {(loading || !rows.length) && (
          <tr>
            <td colSpan={pick ? 10 : 9} className="py-6 text-center text-muted-foreground">
              {loading ? 'Loading…' : 'No SPOCs in this stage for the current filters'}
            </td>
          </tr>
        )}
        {view.map((r, i) => {
          const st = WA_STAGE_INFO[r.stage];
          const where = [r.district, r.instState || r.sState].filter(Boolean).join(', ');
          return (
            <tr key={r.id}>
              {pick && (
                <td>
                  <input
                    type="checkbox"
                    checked={pick.selected.has(r.id)}
                    onChange={() => pick.toggle(r.id)}
                  />
                </td>
              )}
              <td className="text-muted-foreground">{i + 1}</td>
              <td>
                <Link className="hover:underline" href={`/clients/${r.clientId}`}>
                  {r.institute || '(no client)'}
                </Link>
                {where && <div className="text-[10px] text-muted-foreground">{where}</div>}
              </td>
              <td>{r.category || '–'}</td>
              <td>{r.name || '–'}</td>
              <td>{r.designation || '–'}</td>
              <td>{r.spocBy || '–'}</td>
              <td className="whitespace-nowrap font-mono">
                {r.mobile}
                {(shared?.get(r.mobile) ?? 0) > 1 && (
                  <span
                    className="ml-1 rounded bg-amber-100 px-1 font-sans text-[10px] text-amber-800"
                    title={`The same mobile is on ${shared!.get(r.mobile)} SPOC rows in this list: it gets one message`}
                  >
                    shared ×{shared!.get(r.mobile)}
                  </span>
                )}
                {r.personal === false && (
                  <span
                    className="ml-1 rounded bg-rose-100 px-1 font-sans text-[10px] text-rose-800"
                    title="Not a personal mobile (written like a landline, a company's own number, or shared by 2+ people). KaaS / TaaS / OEM SPOCs are only messaged on a personal number."
                  >
                    🏢 office
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap">
                <button
                  type="button"
                  className="text-left hover:underline"
                  title={`${st.tip} - click for the WhatsApp history`}
                  onClick={() => onHistory?.(r)}
                >
                  <span
                    className="rounded-full px-1.5 py-0.5"
                    style={{ background: `${st.dot}22`, color: st.dot }}
                  >
                    {st.icon} {st.label}
                  </span>
                  {(r.nSent > 0 || r.nFailed > 0) && (
                    <div className="text-[10px] text-muted-foreground">
                      {fmtNumber(r.nSent)}× sent
                      {r.nFailed ? `, ${fmtNumber(r.nFailed)} failed` : ''}
                      {r.lastAt ? ` · last ${fmtDate(r.lastAt)}` : ''}
                    </div>
                  )}
                </button>
              </td>
              <td className="whitespace-nowrap" title={r.meetEv ?? undefined}>
                {r.meet || r.meetC ? (
                  <>
                    <span className="text-emerald-700">📅 {r.meet} booked</span>
                    {!!r.meetC && (
                      <div className="text-[10px] text-muted-foreground">{r.meetC} cancelled</div>
                    )}
                    {r.meetAt && (
                      <div className="text-[10px] text-muted-foreground">
                        {fmtDateTime(r.meetAt)}
                      </div>
                    )}
                  </>
                ) : (
                  '–'
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const CLIENT_SORT: Record<string, (r: WaClientRow) => string | number> = {
  inst: r => r.institute,
  type: r => r.instType,
  cat: r => r.category,
  n: r => r.n,
  fresh: r => r.fresh,
  msg: r => r.messaged,
  del: r => r.delivered,
  rep: r => r.replied,
  fail: r => r.failed,
};

function ClientTable({
  rows,
  loading,
  onPick,
}: {
  rows: WaClientRow[];
  loading: boolean;
  onPick?: (client: string) => void;
}) {
  const { view, th } = useSort(rows, CLIENT_SORT);
  return (
    <table className="crm-sheet">
      <thead className="sticky top-0 z-10">
        <tr>
          <th className="w-8">#</th>
          {th('inst', 'Client')}
          {th('type', 'Industry')}
          {th('cat', 'Category')}
          {th('n', 'SPOCs with mobile', 'text-right')}
          {th('fresh', 'Never messaged', 'text-right')}
          {th('msg', 'Messaged', 'text-right')}
          {th('del', 'Delivered', 'text-right')}
          {th('rep', 'Replied', 'text-right')}
          {th('fail', 'Not delivered', 'text-right')}
        </tr>
      </thead>
      <tbody>
        {(loading || !rows.length) && (
          <tr>
            <td colSpan={10} className="py-6 text-center text-muted-foreground">
              {loading ? 'Loading…' : 'No client here for the current filters'}
            </td>
          </tr>
        )}
        {view.map((r, i) => {
          const where = [r.district, r.instState].filter(Boolean).join(', ');
          return (
            <tr key={r.cid}>
              <td className="text-muted-foreground">{i + 1}</td>
              <td>
                {onPick ? (
                  <button
                    type="button"
                    className="text-left hover:underline"
                    title="List its SPOCs in WA Create Campaign"
                    onClick={() => onPick(r.institute)}
                  >
                    {r.institute}
                  </button>
                ) : (
                  <Link className="hover:underline" href={`/clients/${r.cid}`}>
                    {r.institute}
                  </Link>
                )}
                {where && <div className="text-[10px] text-muted-foreground">{where}</div>}
              </td>
              <td>{r.instType || '–'}</td>
              <td>{r.category || '–'}</td>
              <td className="text-right">{r.n}</td>
              <td className="text-right">{r.fresh || ''}</td>
              <td className="text-right">{r.messaged || ''}</td>
              <td className="text-right">{r.delivered || ''}</td>
              <td className="text-right text-emerald-700">{r.replied || ''}</td>
              <td className="text-right text-destructive">{r.failed || ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
