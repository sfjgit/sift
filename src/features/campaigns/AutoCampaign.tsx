// File: AutoCampaign.tsx
// Path: src/features/campaigns/AutoCampaign.tsx
//
// F4 — ⚡ Auto-Campaign (CASPA "PRE CAMPAIGN AUTOMATION"): one tab in the 📣 Campaigns hub with CASPA's sub-tabs
//   Select & generate   the day's pick (size bands → 2 SPOCs per client, each sales person's quota, oldest-templated
//                       first, nobody written today); ✍️ queue their personalised mails (your own Claude key)
//   Generated templates what Auto-Campaign wrote on a day, and whether it is in a campaign yet
//   Create & assign     one campaign per sales person from those mails (≤ 50 each), one approval level
//   Daily report        day × sales person: picked, written, skipped, assigned, cost
//   Settings            bands, sales people, quotas, model, auto-pilot (admins)
// The workspace filters narrow the pick, as in CASPA.

'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserPicker } from '@/components/pickers/pickers';
import { api, toApiError } from '@/lib/api/client';
import { fmtDateTime, fmtNumber } from '@/lib/format';

type Sub = 'select' | 'templates' | 'assign' | 'report' | 'settings';

interface Config {
  categories: string[];
  salesUserIds: string[];
  sales: { id: string; name: string }[];
  perSales: number;
  totalCap: number;
  perClient: number;
  model: string;
  autopilot: boolean;
  autopilotAt: string;
  autopilotByName: string | null;
  lastPilotDay: string | null;
  lastPilotNote: string | null;
  canEdit: boolean;
}
interface Pick {
  salesId: string;
  sales: string;
  clientId: string;
  client: string;
  category: string;
  last: string | null;
  spocId: string;
  name: string;
  designation: string | null;
  email: string;
  phone: string | null;
  phone2: string | null;
  spocBy: string | null;
  assignSales: string;
}
interface Selection {
  rows: Pick[];
  people: {
    id: string;
    name: string;
    n: number;
    written: number;
    clients: number;
    withSpoc: number;
    spocs: number;
    why: string;
  }[];
  clientsFound: number;
  perSales: number;
  perClient: number;
  categories: string[];
  filtered: boolean;
}
interface Generated {
  date: string;
  rows: {
    spocId: string;
    name: string | null;
    designation: string | null;
    email: string | null;
    client: string | null;
    sales: string;
    spocBy: string | null;
    subject: string | null;
    flags: string[];
    writtenAt: string;
    costUsd: number;
    campaign: { id: string; name: string } | null;
  }[];
}
interface AssignOut {
  groups: number;
  results: {
    salesId: string;
    sales: string;
    spocs: number;
    campaign: { id: string; name: string; date: string; time: string } | null;
    assigned: number;
    message: string | null;
    skipText: string[];
  }[];
}
interface Report {
  from: string;
  to: string;
  rows: {
    day: string;
    sales: string;
    picked: number;
    written: number;
    skipped: number;
    failed: number;
    waiting: number;
    assigned: number;
    campaigns: string[];
    costUsd: number;
  }[];
}

const SUBS: [Sub, string][] = [
  ['select', '1 · Select & generate'],
  ['templates', '2 · Generated templates'],
  ['assign', '3 · Create & assign'],
  ['report', '4 · Daily report'],
  ['settings', '⚙ Settings & auto-pilot'],
];
const today = (back = 0) =>
  new Date(Date.now() + 5.5 * 3600e3 - back * 864e5).toISOString().slice(0, 10);
const clean = (p: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(p).filter(
      ([k, v]) =>
        !['page', 'limit', 'sortBy', 'sortDir'].includes(k) &&
        v !== undefined &&
        v !== '' &&
        !(Array.isArray(v) && !v.length)
    )
  );

function Empty({ cols, text }: { cols: number; text: string }) {
  return (
    <tr>
      <td colSpan={cols} className="py-6 text-center text-muted-foreground">
        {text}
      </td>
    </tr>
  );
}

export function AutoCampaignPane({ params }: { params: Record<string, unknown> }) {
  const [sub, setSub] = useState<Sub>('select');
  const cfg = useQuery({
    queryKey: ['auto-campaign', 'config'],
    queryFn: () => api.get<Config>('/auto-campaign/config'),
  });
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        {SUBS.map(([k, l]) => (
          <Button
            key={k}
            size="sm"
            variant={sub === k ? 'secondary' : 'ghost'}
            onClick={() => setSub(k)}
          >
            {l}
          </Button>
        ))}
        {cfg.data && (
          <span className="ml-auto text-muted-foreground">
            Auto-pilot{' '}
            <b className={cfg.data.autopilot ? 'text-emerald-600' : undefined}>
              {cfg.data.autopilot ? `ON from ${cfg.data.autopilotAt}` : 'off'}
            </b>
            {cfg.data.lastPilotDay &&
              ` · ${cfg.data.lastPilotDay}: ${cfg.data.lastPilotNote ?? ''}`}
          </span>
        )}
      </div>
      {sub === 'select' && <SelectPane params={params} />}
      {sub === 'templates' && <TemplatesPane />}
      {sub === 'assign' && <AssignPane />}
      {sub === 'report' && <ReportPane />}
      {sub === 'settings' && cfg.data && <SettingsPane cfg={cfg.data} />}
    </div>
  );
}

function SelectPane({ params }: { params: Record<string, unknown> }) {
  const qc = useQueryClient();
  const p = useMemo(() => clean(params), [params]);
  const q = useQuery({
    queryKey: ['auto-campaign', 'select', p],
    queryFn: () => api.get<Selection>('/auto-campaign/select', p),
  });
  const [off, setOff] = useState<Set<string>>(new Set());
  const rows = q.data?.rows ?? [];
  const chosen = rows.filter(r => !off.has(r.spocId)).map(r => r.spocId);
  const gen = useMutation({
    mutationFn: () =>
      api.post<{ queued: number; alreadyQueued: number }>('/auto-campaign/generate', {
        spocIds: chosen,
      }),
    onSuccess: r => {
      toast.success(
        `${fmtNumber(r.queued)} queued for writing${r.alreadyQueued ? ` · ${r.alreadyQueued} already in the queue` : ''} — see ✍️ Writing queue`
      );
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const toggle = (id: string) =>
    setOff(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="space-y-2">
      {q.data && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">
            {fmtNumber(q.data.clientsFound)} clients in{' '}
            {q.data.categories.join(' · ') || 'no band (set them in ⚙ Settings)'} · quota{' '}
            {q.data.perSales} per person · {q.data.perClient} per client
            {q.data.filtered && ' · narrowed by the workspace filters'}
          </span>
          <Button
            size="sm"
            className="ml-auto"
            disabled={!chosen.length || gen.isPending}
            onClick={() => gen.mutate()}
          >
            ✍️ Write mails for {fmtNumber(chosen.length)}
          </Button>
        </div>
      )}
      {!!q.data?.people.length && (
        <div className="flex flex-wrap gap-1">
          {q.data.people.map(x => (
            <span
              key={x.id}
              className="rounded border px-1.5 py-0.5"
              title={`${x.clients} clients · ${x.withSpoc} with a usable SPOC · ${x.spocs} SPOCs${x.why ? ` — ${x.why}` : ''}`}
            >
              {x.name} <b>{x.n}</b>
              {x.written > 0 && (
                <span className="text-muted-foreground"> (+{x.written} today)</span>
              )}
            </span>
          ))}
        </div>
      )}
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-6">
                <input
                  type="checkbox"
                  checked={!!rows.length && !off.size}
                  onChange={e =>
                    setOff(e.target.checked ? new Set() : new Set(rows.map(r => r.spocId)))
                  }
                />
              </th>
              <th>Sales person</th>
              <th>Client</th>
              <th>Category</th>
              <th>Last templated</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>SPOC by</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <Empty
                cols={10}
                text={
                  q.isLoading
                    ? 'Picking…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'Nobody to pick today — every SPOC that fits was written already, or no client is in these bands.'
                }
              />
            )}
            {rows.map(r => (
              <tr key={r.spocId} className={off.has(r.spocId) ? 'opacity-50' : undefined}>
                <td>
                  <input
                    type="checkbox"
                    checked={!off.has(r.spocId)}
                    onChange={() => toggle(r.spocId)}
                  />
                </td>
                <td>{r.sales}</td>
                <td>{r.client}</td>
                <td>{r.category}</td>
                <td className="whitespace-nowrap">{r.last ? fmtDateTime(r.last) : 'never'}</td>
                <td>{r.name}</td>
                <td>{r.designation}</td>
                <td>{r.email}</td>
                <td>{[r.phone, r.phone2].filter(Boolean).join(' / ')}</td>
                <td>{r.spocBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TemplatesPane() {
  const [day, setDay] = useState(today);
  const q = useQuery({
    queryKey: ['auto-campaign', 'templates', day],
    queryFn: () => api.get<Generated>('/auto-campaign/templates', { date: day }),
  });
  const rows = q.data?.rows ?? [];
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        Written on
        <Input
          type="date"
          className="h-7 w-40"
          value={day}
          onChange={e => setDay(e.target.value)}
        />
        <span className="text-muted-foreground">
          {fmtNumber(rows.length)} mails · {fmtNumber(rows.filter(r => r.campaign).length)} in a
          campaign · open one in Templates to read it
        </span>
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Sales person</th>
              <th>Client</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>First subject</th>
              <th>Check</th>
              <th>Written</th>
              <th className="text-right">Cost</th>
              <th>Campaign</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || !rows.length) && (
              <Empty
                cols={9}
                text={q.isLoading ? 'Loading…' : 'Auto-Campaign wrote nothing on this day.'}
              />
            )}
            {rows.map(r => (
              <tr key={r.spocId}>
                <td>{r.sales}</td>
                <td>{r.client}</td>
                <td>{r.name}</td>
                <td>{r.designation}</td>
                <td className="max-w-72 truncate" title={r.subject ?? undefined}>
                  {r.subject}
                </td>
                <td className="max-w-60 truncate text-amber-700" title={r.flags.join('\n')}>
                  {r.flags.length ? `⚠ ${r.flags.length}` : ''}
                </td>
                <td className="whitespace-nowrap">{fmtDateTime(r.writtenAt)}</td>
                <td className="text-right">${r.costUsd.toFixed(3)}</td>
                <td>
                  {r.campaign ? (
                    r.campaign.name
                  ) : (
                    <span className="text-muted-foreground">not yet</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AssignPane() {
  const qc = useQueryClient();
  const [day, setDay] = useState(today);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const q = useQuery({
    queryKey: ['auto-campaign', 'templates', day],
    queryFn: () => api.get<Generated>('/auto-campaign/templates', { date: day }),
  });
  const waiting = (q.data?.rows ?? []).filter(r => !r.campaign);
  const per = new Map<string, number>();
  for (const r of waiting)
    per.set(r.sales || 'No sales person', (per.get(r.sales || 'No sales person') ?? 0) + 1);
  const run = useMutation({
    mutationFn: () =>
      api.post<AssignOut>('/auto-campaign/assign', { day, date, ...(time && { time }) }),
    onSuccess: r => {
      const made = r.results.filter(x => x.campaign).length;
      toast.success(`${made} campaign(s) created and sent for approval`);
      qc.invalidateQueries({ queryKey: ['auto-campaign'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        Mails written on
        <Input
          type="date"
          className="h-7 w-40"
          value={day}
          onChange={e => setDay(e.target.value)}
        />
        → campaign date
        <Input
          type="date"
          className="h-7 w-40"
          value={date}
          onChange={e => setDate(e.target.value)}
        />
        time
        <Input
          type="time"
          className="h-7 w-28"
          value={time}
          onChange={e => setTime(e.target.value)}
          title="Empty = the next free slot"
        />
        <Button
          size="sm"
          disabled={!waiting.length || !date || run.isPending}
          onClick={() => run.mutate()}
        >
          ⚡ Create & assign {fmtNumber(waiting.length)}
        </Button>
      </div>
      <p className="text-muted-foreground">
        One campaign per sales person (at most 50 SPOCs each), each SPOC with their own written
        mails, from your sender mailboxes; one approval level. The usual checks apply (spacing,
        holidays, 5-day repeat, 3 per company per sender).
      </p>
      <div className="flex flex-wrap gap-1">
        {[...per].map(([k, n]) => (
          <span key={k} className="rounded border px-1.5 py-0.5">
            {k} <b>{n}</b>
          </span>
        ))}
        {!q.isLoading && !waiting.length && (
          <span className="text-muted-foreground">
            No written mail is waiting for a campaign on this day.
          </span>
        )}
      </div>
      {run.data && (
        <div className="crm-box crm-scroll max-h-[45vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Sales person</th>
                <th className="text-right">SPOCs</th>
                <th className="text-right">Assigned</th>
                <th>Campaign</th>
                <th>Not taken</th>
              </tr>
            </thead>
            <tbody>
              {run.data.results.map((r, i) => (
                <tr key={i}>
                  <td>{r.sales}</td>
                  <td className="text-right">{r.spocs}</td>
                  <td className="text-right">{r.assigned}</td>
                  <td>
                    {r.campaign ? (
                      `${r.campaign.name} · ${r.campaign.date} ${r.campaign.time}`
                    ) : (
                      <span className="text-destructive">{r.message}</span>
                    )}
                  </td>
                  <td className="max-w-96 truncate" title={r.skipText.join('\n')}>
                    {r.skipText.join('; ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReportPane() {
  const [to, setTo] = useState(today);
  const [from, setFrom] = useState(() => today(13));
  const q = useQuery({
    queryKey: ['auto-campaign', 'report', from, to],
    queryFn: () => api.get<Report>('/auto-campaign/report', { from, to }),
  });
  const rows = q.data?.rows ?? [];
  const sum = (k: 'picked' | 'written' | 'skipped' | 'failed' | 'assigned') =>
    rows.reduce((t, r) => t + r[k], 0);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        From
        <Input
          type="date"
          className="h-7 w-40"
          value={from}
          onChange={e => setFrom(e.target.value)}
        />
        to
        <Input type="date" className="h-7 w-40" value={to} onChange={e => setTo(e.target.value)} />
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Day</th>
              <th>Sales person</th>
              <th className="text-right">Picked</th>
              <th className="text-right">Written</th>
              <th className="text-right">Skipped</th>
              <th className="text-right">Failed</th>
              <th className="text-right">Waiting</th>
              <th className="text-right">Assigned</th>
              <th>Campaigns</th>
              <th className="text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || !rows.length) && (
              <Empty
                cols={10}
                text={q.isLoading ? 'Loading…' : 'No Auto-Campaign activity in these days.'}
              />
            )}
            {rows.map(r => (
              <tr key={`${r.day}${r.sales}`}>
                <td className="whitespace-nowrap">{r.day}</td>
                <td>{r.sales}</td>
                <td className="text-right">{r.picked}</td>
                <td className="text-right">{r.written}</td>
                <td className="text-right">{r.skipped}</td>
                <td className="text-right">{r.failed}</td>
                <td className="text-right">{r.waiting}</td>
                <td className="text-right">{r.assigned}</td>
                <td className="max-w-80 truncate" title={r.campaigns.join('\n')}>
                  {r.campaigns.join(', ')}
                </td>
                <td className="text-right">${r.costUsd.toFixed(2)}</td>
              </tr>
            ))}
            {!!rows.length && (
              <tr className="font-semibold">
                <td colSpan={2}>Total</td>
                <td className="text-right">{sum('picked')}</td>
                <td className="text-right">{sum('written')}</td>
                <td className="text-right">{sum('skipped')}</td>
                <td className="text-right">{sum('failed')}</td>
                <td />
                <td className="text-right">{sum('assigned')}</td>
                <td />
                <td className="text-right">
                  ${rows.reduce((t, r) => t + r.costUsd, 0).toFixed(2)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SettingsPane({ cfg }: { cfg: Config }) {
  const qc = useQueryClient();
  const [bands, setBands] = useState(cfg.categories.join('\n'));
  const [sales, setSales] = useState(cfg.sales);
  const [perSales, setPerSales] = useState(cfg.perSales);
  const [totalCap, setTotalCap] = useState(cfg.totalCap);
  const [perClient, setPerClient] = useState(cfg.perClient);
  const [model, setModel] = useState(cfg.model);
  const [autoAt, setAutoAt] = useState(cfg.autopilotAt);
  const models = useQuery({
    queryKey: ['personal-mails', 'models'],
    queryFn: () =>
      api.get<{ default: string; models: { id: string; label: string }[] }>(
        '/personal-mails/models'
      ),
  });
  const save = useMutation({
    mutationFn: (extra: { autopilot?: boolean }) =>
      api.put<Config>('/auto-campaign/config', {
        categories: bands
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean),
        salesUserIds: sales.map(s => s.id),
        perSales,
        totalCap,
        perClient,
        model,
        autopilotAt: autoAt,
        ...extra,
      }),
    onSuccess: () => {
      toast.success('Saved');
      qc.invalidateQueries({ queryKey: ['auto-campaign'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const ro = !cfg.canEdit;
  const num = (v: number, set: (n: number) => void, title: string) => (
    <Input
      type="number"
      className="h-7 w-20"
      value={v}
      disabled={ro}
      title={title}
      onChange={e => set(Number(e.target.value) || 0)}
    />
  );
  return (
    <div className="grid max-w-4xl gap-3 md:grid-cols-2">
      <div className="space-y-1">
        <div className="font-medium">Client size bands</div>
        <textarea
          className="h-36 w-full rounded border bg-background p-1.5 font-mono"
          value={bands}
          disabled={ro}
          onChange={e => setBands(e.target.value)}
        />
        <p className="text-muted-foreground">
          One per line. A client is picked when its category (or CSR band) contains one of these —
          spaces and case ignored.
        </p>
      </div>
      <div className="space-y-1">
        <div className="font-medium">Sales people ({sales.length})</div>
        <div className="flex flex-wrap gap-1">
          {sales.map(s => (
            <span key={s.id} className="rounded border px-1.5 py-0.5">
              {s.name}
              {!ro && (
                <button
                  className="ml-1 text-muted-foreground hover:text-destructive"
                  onClick={() => setSales(x => x.filter(y => y.id !== s.id))}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        {!ro && (
          <UserPicker
            value={null}
            placeholder="Add a sales person…"
            onChange={(id, opt) => {
              if (id && !sales.some(s => s.id === id))
                setSales(x => [...x, { id, name: opt?.label ?? id }]);
            }}
          />
        )}
        <p className="text-muted-foreground">
          Empty = everyone who is the Assigned Sales of a client in the bands.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        Per person {num(perSales, setPerSales, 'SPOCs a day per sales person')}
        daily total{' '}
        {num(totalCap, setTotalCap, '> 0: this total is shared equally (overrides per person)')}
        per client {num(perClient, setPerClient, 'SPOCs per client in the first pass')}
      </div>
      <div className="flex items-center gap-2">
        Model
        <select
          className="h-7 rounded border bg-background px-1"
          value={model}
          disabled={ro}
          onChange={e => setModel(e.target.value)}
        >
          {models.data?.models.map(m => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1 rounded border p-2 md:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <b>Auto-pilot</b>
          {cfg.autopilot ? (
            <span className="text-emerald-600">
              ON — runs as {cfg.autopilotByName ?? '?'} (their Claude key and sender mailboxes)
            </span>
          ) : (
            <span className="text-muted-foreground">off</span>
          )}
          from
          <Input
            type="time"
            className="h-7 w-28"
            value={autoAt}
            disabled={ro}
            onChange={e => setAutoAt(e.target.value)}
          />
          IST, working days
          {!ro && (
            <Button
              size="sm"
              variant={cfg.autopilot ? 'outline' : 'default'}
              disabled={save.isPending}
              onClick={() => save.mutate({ autopilot: !cfg.autopilot })}
            >
              {cfg.autopilot ? 'Switch off' : 'Switch on (as me)'}
            </Button>
          )}
        </div>
        <p className="text-muted-foreground">
          Each working day from that time it picks the SPOCs, writes their mails, and once they are
          written creates one campaign per sales person (for the same day, or the next working day
          after 17:00) and sends them for approval.
          {cfg.lastPilotDay && ` Last run ${cfg.lastPilotDay}: ${cfg.lastPilotNote ?? ''}`}
        </p>
      </div>
      {!ro && (
        <div>
          <Button size="sm" disabled={save.isPending} onClick={() => save.mutate({})}>
            Save settings
          </Button>
        </div>
      )}
    </div>
  );
}
