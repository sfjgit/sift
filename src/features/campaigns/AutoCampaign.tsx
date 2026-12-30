// File: AutoCampaign.tsx
// Path: src/features/campaigns/AutoCampaign.tsx
//
// F4 — ⚡ Auto-Campaign (CASPA "PRE CAMPAIGN AUTOMATION"): one tab in the 📣 Campaigns hub with CASPA's sub-tabs
//   Select & generate   the day's pick (size bands → 2 SPOCs per client, each sales person's quota, oldest-templated
//                       first, nobody written today); ✍️ queue their personalised mails (your own Claude key)
//   Generated templates what Auto-Campaign wrote on a day, and whether it is in a campaign yet
//   Create & assign     one campaign per sales person from those mails (≤ 50 each), one approval level
//   Auto create & assign bands, sales people, quotas, model, auto-pilot (admins)
//   Daily report        day × sales person: picked, written, skipped, assigned, cost; a number opens its SPOCs
// The workspace filters narrow the pick, as in CASPA.

'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CONTROL, Field, GO_BTN, PICK_BTN, PickPill, SectionHead } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { UserPicker } from '@/components/pickers/pickers';
import { api, toApiError } from '@/lib/api/client';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CampaignLink } from './CampaignDetail';
import { MyClaudeKeyDialog } from './MyClaudeKey';
import { SavedTemplateView } from './SavedTemplates';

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
    templateId: string | null;
    model: string;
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
    salesId: string;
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

type ReportKind = 'picked' | 'written' | 'skipped' | 'failed' | 'waiting' | 'assigned';
interface ReportLine {
  spocId: string;
  status: string;
  note: string | null;
  campaign: { id: string; name: string } | null;
  name: string | null;
  designation: string | null;
  email: string | null;
  client: string | null;
  category: string | null;
  templateId: string | null;
  subject: string | null;
}
interface QueueJob {
  spocId: string;
  status: string;
  why: string | null;
}
const JOB: Record<string, string> = {
  queued: 'Waiting',
  paused: 'Paused',
  running: 'Writing…',
  done: 'Done',
  skipped: 'Skipped',
  failed: 'Failed',
  cancelled: 'Cleared',
};
const BAR = 'flex flex-wrap items-end gap-2.5';
const CHIP = 'rounded-full border bg-muted/50 px-2.5 py-1';

const SUBS: [Sub, string][] = [
  ['select', '1 · Select & generate'],
  ['templates', '2 · Generated templates'],
  ['assign', '3 · Create & assign'],
  ['settings', '4 · Auto create & assign'],
  ['report', '5 · Daily report'],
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

export function AutoCampaignPane({
  params,
  onUse,
}: {
  params: Record<string, unknown>;
  /** take the ticked templates to Create Campaign */
  onUse: (spocIds: string[]) => void;
}) {
  const [sub, setSub] = useState<Sub>('select');
  const cfg = useQuery({
    queryKey: ['auto-campaign', 'config'],
    queryFn: () => api.get<Config>('/auto-campaign/config'),
  });
  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {SUBS.map(([k, l]) => (
          <PickPill key={k} on={sub === k} onClick={() => setSub(k)}>
            {l}
          </PickPill>
        ))}
        {cfg.data && (
          <span className="ml-auto text-muted-foreground">
            Auto pilot{' '}
            <b
              className={
                cfg.data.autopilot ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'
              }
            >
              {cfg.data.autopilot ? `ON from ${cfg.data.autopilotAt}` : 'off'}
            </b>
            {cfg.data.lastPilotDay &&
              ` · ${cfg.data.lastPilotDay}: ${cfg.data.lastPilotNote ?? ''}`}
          </span>
        )}
      </div>
      {sub === 'select' && <SelectPane params={params} defaultModel={cfg.data?.model ?? ''} />}
      {sub === 'templates' && <TemplatesPane onUse={onUse} />}
      {sub === 'assign' && <AssignPane />}
      {sub === 'report' && <ReportPane />}
      {sub === 'settings' &&
        (cfg.data ? (
          <SettingsPane cfg={cfg.data} />
        ) : (
          <p className={cfg.isError ? 'text-destructive' : 'text-muted-foreground'}>
            {cfg.isError ? toApiError(cfg.error).message : 'Loading…'}
          </p>
        ))}
    </div>
  );
}

function SelectPane({
  params,
  defaultModel,
}: {
  params: Record<string, unknown>;
  defaultModel: string;
}) {
  const qc = useQueryClient();
  const p = useMemo(() => clean(params), [params]);
  const q = useQuery({
    queryKey: ['auto-campaign', 'select', p],
    queryFn: () => api.get<Selection>('/auto-campaign/select', p),
  });
  const models = useQuery({
    queryKey: ['personal-mails', 'models'],
    queryFn: () =>
      api.get<{ default: string; models: { id: string; label: string }[] }>(
        '/personal-mails/models'
      ),
  });
  const key = useQuery({
    queryKey: ['me', 'ai-key'],
    queryFn: () => api.get<{ hasOwn: boolean; masked: string }>('/me/ai-key'),
  });
  // the writing queue: how far each picked SPOC's mails are
  const queue = useQuery({
    queryKey: ['personal-mails', 'queue'],
    queryFn: () =>
      api.get<{ counts: Record<string, number>; jobs: QueueJob[] }>('/personal-mails/queue'),
    refetchInterval: d =>
      (d.state.data?.counts.queued ?? 0) + (d.state.data?.counts.running ?? 0) > 0 ? 5000 : false,
  });
  const job = useMemo(() => {
    const m = new Map<string, QueueJob>();
    // newest first: the first one is where that SPOC stands now
    for (const j of queue.data?.jobs ?? []) if (!m.has(j.spocId)) m.set(j.spocId, j);
    return m;
  }, [queue.data]);
  const c = queue.data?.counts ?? {};
  const waiting = (c.queued ?? 0) + (c.paused ?? 0);

  const [model, setModel] = useState('');
  const [keyOpen, setKeyOpen] = useState(false);
  const [overview, setOverview] = useState(false);
  const [off, setOff] = useState<Set<string>>(new Set());
  const rows = q.data?.rows ?? [];
  const chosen = rows.filter(r => !off.has(r.spocId)).map(r => r.spocId);
  const noKey = !!key.data && !key.data.hasOwn;
  const pick = model || defaultModel;

  const gen = useMutation({
    mutationFn: (spocIds: string[]) =>
      api.post<{ queued: number; alreadyQueued: number }>('/auto-campaign/generate', {
        spocIds,
        ...(pick && { model: pick }),
      }),
    onSuccess: r => {
      toast.success(
        `${fmtNumber(r.queued)} queued for writing${r.alreadyQueued ? ` · ${r.alreadyQueued} already in the queue` : ''} — see ✍️ Writing queue`
      );
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const stop = useMutation({
    mutationFn: () => api.post<{ changed: number }>('/personal-mails/queue/clear'),
    onSuccess: r => {
      toast.success(`${fmtNumber(r.changed)} taken out of the queue`);
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const select = async () => {
    setOff(new Set());
    return (await q.refetch()).data?.rows ?? [];
  };
  const both = async () => {
    const ids = (await select()).map(r => r.spocId);
    if (ids.length) gen.mutate(ids);
    else toast.info('Nobody to pick today');
  };
  const toggle = (id: string) =>
    setOff(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="space-y-2.5">
      <div>
        <SectionHead>
          Auto-Campaign{' '}
          <small className="text-[11px] font-normal tracking-normal normal-case">
            {q.data
              ? `clients of ${q.data.categories.join(' and ') || 'no size band yet (tab 4)'}, ${q.data.perClient} SPOCs per client, shared equally between the sales people, then personalised templates are written`
              : 'picking the clients and SPOCs…'}
          </small>
        </SectionHead>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            title="Only pick the clients and SPOCs — nothing is written"
            disabled={q.isFetching}
            onClick={() => void select()}
          >
            1. Select clients
          </Button>
          <Button
            size="sm"
            variant="outline"
            title="Read-only: the sales people and how many clients / SPOCs each has"
            aria-pressed={overview}
            disabled={!q.data}
            onClick={() => setOverview(v => !v)}
          >
            👥 Assigned Sales overview
          </Button>
          <Button
            size="sm"
            variant="outline"
            title="Write the templates for the SPOCs ticked below"
            disabled={!chosen.length || noKey || gen.isPending || q.isFetching}
            onClick={() => gen.mutate(chosen)}
          >
            2. Generate templates ({fmtNumber(chosen.length)})
          </Button>
          <Button
            size="sm"
            className={PICK_BTN}
            title="Stop writing now and empty the writing queue (emails already written are kept)"
            disabled={!waiting || stop.isPending}
            onClick={() => stop.mutate()}
          >
            ■ Stop &amp; clear queue
          </Button>
          <Button
            size="sm"
            className={GO_BTN}
            title="Both steps at once: pick today's SPOCs, then write for all of them with your Claude key"
            disabled={noKey || gen.isPending || q.isFetching}
            onClick={() => void both()}
          >
            ⚡ Select SPOCs &amp; write templates
          </Button>
          <select
            className={cn(CONTROL, 'h-8 w-auto')}
            value={pick}
            title="Claude model used to write the templates"
            aria-label="Claude model"
            onChange={e => setModel(e.target.value)}
          >
            {(models.data?.models ?? []).map(m => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            title="Add or change your own Claude API key (saved for your login)"
            onClick={() => setKeyOpen(true)}
          >
            🔑 My Claude key
          </Button>
          <span className={noKey ? 'text-destructive' : 'text-muted-foreground'}>
            {noKey ? 'No key of your own yet' : key.data && `Using your key ${key.data.masked}`}
          </span>
        </div>
      </div>
      {q.data && (
        <p>
          <b>{fmtNumber(rows.length)}</b> SPOCs of{' '}
          <b>{fmtNumber(new Set(rows.map(r => r.clientId)).size)}</b> clients ·{' '}
          {fmtNumber(q.data.clientsFound)} clients in the bands · {q.data.perSales} per sales person
          {q.data.filtered && ' · narrowed by the workspace filters'}
          {(waiting > 0 || !!c.running) &&
            ` · writing queue: ${fmtNumber(waiting)} waiting, ${fmtNumber(c.running ?? 0)} being written`}
        </p>
      )}
      {!!q.data?.people.length && !overview && (
        <div className="flex flex-wrap gap-1.5">
          {q.data.people.map(x => (
            <span
              key={x.id}
              className={CHIP}
              title={`${x.clients} clients · ${x.withSpoc} with a usable SPOC · ${x.spocs} SPOCs${x.why ? ` — ${x.why}` : ''}`}
            >
              {x.name}: <b>{x.n}</b>
              {x.written > 0 && ` new + ${x.written} written today`} / {q.data.perSales}
            </span>
          ))}
        </div>
      )}
      {overview && q.data && (
        <div className="crm-box crm-scroll">
          <table className="crm-sheet">
            <thead>
              <tr>
                {/* prettier-ignore */}
                {[
                  '#',
                  'Assigned Sales',
                  'Clients',
                  'With a usable SPOC',
                  'SPOCs',
                  'Picked now',
                  'Written today',
                  'Quota',
                  'Why fewer',
                ].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!q.data.people.length && <Empty cols={9} text="No sales person yet (tab 4)" />}
              {q.data.people.map((x, i) => (
                <tr key={x.id}>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="font-semibold">{x.name}</td>
                  <td>{fmtNumber(x.clients)}</td>
                  <td>{fmtNumber(x.withSpoc)}</td>
                  <td>{fmtNumber(x.spocs)}</td>
                  <td>{fmtNumber(x.n)}</td>
                  <td>{fmtNumber(x.written)}</td>
                  <td>{fmtNumber(q.data.perSales)}</td>
                  <td>{x.why || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-6">
                <input
                  type="checkbox"
                  aria-label="Tick / untick all"
                  checked={!!rows.length && !off.size}
                  onChange={e =>
                    setOff(e.target.checked ? new Set() : new Set(rows.map(r => r.spocId)))
                  }
                />
              </th>
              {/* prettier-ignore */}
              {[
                '#',
                'Template progress',
                'Picked for',
                'Client',
                'Assigned Sales',
                'SPOC By',
                'Category',
                'SPOC',
                'Designation',
                'Email',
                'Mobile 1',
                'Mobile 2',
                'Last templated',
              ].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <Empty
                cols={14}
                text={
                  q.isLoading
                    ? 'Picking…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'Nobody to pick today — every SPOC that fits was written already, or no client is in these bands.'
                }
              />
            )}
            {rows.map((r, i) => {
              const j = job.get(r.spocId);
              return (
                <tr key={r.spocId} className={off.has(r.spocId) ? 'opacity-50' : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Tick ${r.name}`}
                      checked={!off.has(r.spocId)}
                      onChange={() => toggle(r.spocId)}
                    />
                  </td>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="whitespace-nowrap" title={j?.why ?? undefined}>
                    {j ? (JOB[j.status] ?? j.status) : '—'}
                  </td>
                  <td className="whitespace-nowrap">{r.sales}</td>
                  <td className="font-semibold">{r.client}</td>
                  <td>{r.assignSales || '—'}</td>
                  <td>{r.spocBy ?? '—'}</td>
                  <td>{r.category}</td>
                  <td className="font-semibold">{r.name}</td>
                  <td>{r.designation ?? '—'}</td>
                  <td>{r.email}</td>
                  <td className="whitespace-nowrap">{r.phone ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.phone2 ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.last ? fmtDateTime(r.last) : 'never'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {keyOpen && (
        <MyClaudeKeyDialog
          onClose={() => {
            setKeyOpen(false);
            void key.refetch();
          }}
        />
      )}
    </div>
  );
}

function TemplatesPane({ onUse }: { onUse: (spocIds: string[]) => void }) {
  const [day, setDay] = useState(today);
  const [find, setFind] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [view, setView] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['auto-campaign', 'templates', day],
    queryFn: () => api.get<Generated>('/auto-campaign/templates', { date: day }),
  });
  const n = find.trim().toLowerCase();
  const rows = (q.data?.rows ?? []).filter(
    r =>
      !n ||
      [r.name, r.client, r.email, r.designation, r.sales].some(v => v?.toLowerCase().includes(n))
  );
  const free = rows.filter(r => !r.campaign);
  const ticked = free.filter(r => sel.has(r.spocId)).map(r => r.spocId);
  const toggle = (id: string) =>
    setSel(s => {
      const x = new Set(s);
      if (x.has(id)) x.delete(id);
      else x.add(id);
      return x;
    });
  return (
    <div className="space-y-2.5">
      <div className={BAR}>
        <Field label="Search" className="w-72">
          <input
            type="search"
            className={CONTROL}
            value={find}
            placeholder="Search SPOC, client, email…"
            onChange={e => setFind(e.target.value)}
          />
        </Field>
        <Field label="Written on">
          <input
            type="date"
            className={CONTROL}
            value={day}
            onChange={e => {
              if (!e.target.value) return;
              setDay(e.target.value);
              setSel(new Set());
            }}
          />
        </Field>
        <Button size="sm" variant="outline" className="h-9" onClick={() => void q.refetch()}>
          ↻ Refresh
        </Button>
        <Button
          size="sm"
          className={cn(GO_BTN, 'h-9')}
          disabled={!ticked.length}
          title="Take the ticked templates to Create Campaign"
          onClick={() => onUse(ticked)}
        >
          Create &amp; assign the ticked →
        </Button>
        <span className="pb-2.5">
          {fmtNumber(rows.length)} template{rows.length === 1 ? '' : 's'} ·{' '}
          {fmtNumber(rows.length - free.length)} in a campaign · {fmtNumber(ticked.length)} ticked
        </span>
      </div>
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-6">
                <input
                  type="checkbox"
                  aria-label="Tick / untick all shown"
                  disabled={!free.length}
                  checked={!!free.length && ticked.length === free.length}
                  onChange={e =>
                    setSel(e.target.checked ? new Set(free.map(r => r.spocId)) : new Set())
                  }
                />
              </th>
              {/* prettier-ignore */}
              {[
                '#',
                'SPOC',
                'Designation',
                'Client',
                'Assigned Sales',
                'SPOC By',
                'Email',
                'First subject',
                'Check',
                'Model',
                'Cost',
                'Saved',
                'Campaign',
                'View',
              ].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <Empty
                cols={15}
                text={
                  q.isLoading
                    ? 'Loading generated templates…'
                    : q.isError
                      ? toApiError(q.error).message
                      : n
                        ? 'No generated templates for these filters.'
                        : 'Auto-Campaign wrote nothing on this day.'
                }
              />
            )}
            {rows.map((r, i) => (
              <tr
                key={r.spocId}
                className={r.campaign ? 'opacity-55' : undefined}
                title={r.campaign ? 'Already assigned in a campaign' : undefined}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Tick ${r.name ?? 'this SPOC'}`}
                    disabled={!!r.campaign}
                    checked={!r.campaign && sel.has(r.spocId)}
                    onChange={() => toggle(r.spocId)}
                  />
                </td>
                <td className="text-muted-foreground">{i + 1}</td>
                <td className="font-semibold">{r.name ?? '—'}</td>
                <td>{r.designation ?? '—'}</td>
                <td className="font-semibold">{r.client ?? '—'}</td>
                <td>{r.sales || '—'}</td>
                <td>{r.spocBy ?? '—'}</td>
                <td>{r.email ?? '—'}</td>
                <td className="max-w-72 truncate" title={r.subject ?? undefined}>
                  {r.subject ?? '—'}
                </td>
                <td
                  className="text-amber-700 dark:text-amber-400"
                  title={r.flags.join('\n') || undefined}
                >
                  {r.flags.length ? `⚠ ${r.flags.length}` : ''}
                </td>
                <td className="whitespace-nowrap">{r.model.replace('claude-', '')}</td>
                <td>${r.costUsd.toFixed(3)}</td>
                <td className="whitespace-nowrap">{fmtDateTime(r.writtenAt)}</td>
                <td className="max-w-56 truncate">
                  {r.campaign ? (
                    <CampaignLink id={r.campaign.id} name={r.campaign.name} />
                  ) : (
                    <span className="text-muted-foreground">not yet</span>
                  )}
                </td>
                <td>
                  <PreviewButton id={r.templateId} onOpen={setView} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view && <SavedTemplateView id={view} onClose={() => setView(null)} />}
    </div>
  );
}

function PreviewButton({ id, onOpen }: { id: string | null; onOpen: (id: string) => void }) {
  if (!id) return <>—</>;
  return (
    <button
      type="button"
      className="font-semibold whitespace-nowrap text-blue-700 hover:underline dark:text-blue-400"
      onClick={() => onOpen(id)}
    >
      👁 Preview
    </button>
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
      <SectionHead>
        Create &amp; assign{' '}
        <small className="text-[11px] font-normal tracking-normal normal-case">
          one campaign per sales person (only the SPOCs picked for that person — never mixed)
        </small>
      </SectionHead>
      <div className={BAR}>
        <Field label="Mails written on">
          <input
            type="date"
            className={CONTROL}
            value={day}
            onChange={e => e.target.value && setDay(e.target.value)}
          />
        </Field>
        <Field label="Create & assign on" required>
          <input
            type="date"
            className={CONTROL}
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </Field>
        <Field label="At" hint="(empty = next free slot)">
          <input
            type="time"
            className={CONTROL}
            value={time}
            onChange={e => setTime(e.target.value)}
          />
        </Field>
        <Button
          size="sm"
          className={cn(GO_BTN, 'h-9')}
          disabled={!waiting.length || !date || run.isPending}
          onClick={() => run.mutate()}
        >
          ⚡ Create &amp; assign now ({fmtNumber(waiting.length)})
        </Button>
      </div>
      <p className="text-muted-foreground">
        One campaign per sales person (at most 50 SPOCs each), each SPOC with their own written
        mails, from your sender mailboxes; one approval level. The usual checks apply (spacing,
        holidays, 5-day repeat, 3 per company per sender).
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[...per].map(([k, n]) => (
          <span key={k} className={CHIP}>
            {k}: <b>{n}</b>
          </span>
        ))}
        {q.isError && <span className="text-destructive">{toApiError(q.error).message}</span>}
        {!q.isLoading && !q.isError && !waiting.length && (
          <span className="text-muted-foreground">
            No written mail is waiting for a campaign on this day.
          </span>
        )}
      </div>
      {run.data && (
        <div className="crm-box crm-scroll">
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
  const [open, setOpen] = useState<{
    day: string;
    salesId: string;
    sales: string;
    kind: ReportKind;
  } | null>(null);
  const rows = q.data?.rows ?? [];
  /** a value of the report: the SPOCs behind it */
  const num = (r: Report['rows'][number], kind: ReportKind) => (
    <td className="text-right">
      {r[kind] ? (
        <button
          type="button"
          className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
          onClick={() => setOpen({ day: r.day, salesId: r.salesId, sales: r.sales, kind })}
        >
          {fmtNumber(r[kind])}
        </button>
      ) : (
        0
      )}
    </td>
  );
  const sum = (k: 'picked' | 'written' | 'skipped' | 'failed' | 'assigned') =>
    rows.reduce((t, r) => t + r[k], 0);
  return (
    <div className="space-y-2">
      <div className={BAR}>
        <Field label="From">
          <input
            type="date"
            className={CONTROL}
            value={from}
            max={to}
            onChange={e => e.target.value && setFrom(e.target.value)}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={CONTROL}
            value={to}
            min={from}
            onChange={e => e.target.value && setTo(e.target.value)}
          />
        </Field>
        <Button size="sm" variant="outline" className="h-9" onClick={() => void q.refetch()}>
          ↻ Refresh
        </Button>
        <span className="pb-2.5 text-muted-foreground">
          Daily report of the Auto-Campaign templates, per Assigned Sales — click any value to see
          what is behind it
        </span>
      </div>
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Day</th>
              <th>Assigned Sales</th>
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
            {(q.isLoading || q.isError || !rows.length) && (
              <Empty
                cols={10}
                text={
                  q.isLoading
                    ? 'Loading the daily report…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'No Auto-Campaign activity in these days.'
                }
              />
            )}
            {rows.map(r => (
              <tr key={`${r.day}${r.sales}`}>
                <td className="whitespace-nowrap">{r.day}</td>
                <td>{r.sales}</td>
                {num(r, 'picked')}
                {num(r, 'written')}
                {num(r, 'skipped')}
                {num(r, 'failed')}
                {num(r, 'waiting')}
                {num(r, 'assigned')}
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
      {open && <ReportDetail {...open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ReportDetail({
  day,
  salesId,
  sales,
  kind,
  onClose,
}: {
  day: string;
  salesId: string;
  sales: string;
  kind: ReportKind;
  onClose: () => void;
}) {
  const [view, setView] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['auto-campaign', 'report', 'detail', day, salesId, kind],
    queryFn: () => api.get<ReportLine[]>('/auto-campaign/report/detail', { day, salesId, kind }),
  });
  const rows = q.data ?? [];
  const withCampaign = kind === 'assigned';
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent
        className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 text-xs *:shrink-0')}
      >
        <DialogHeader>
          <DialogTitle>
            {sales} · {kind}
          </DialogTitle>
          <DialogDescription>
            {day}
            {q.data &&
              ` · ${fmtNumber(rows.length)} SPOC${rows.length === 1 ? '' : 's'} of ${fmtNumber(new Set(rows.map(r => r.client)).size)} client(s)`}
          </DialogDescription>
        </DialogHeader>
        <div className="crm-box crm-scroll">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                {/* prettier-ignore */}
                {[
                  '#',
                  'SPOC',
                  'Designation',
                  'Client',
                  'Category',
                  'Email',
                  'First subject',
                  withCampaign ? 'Campaign' : 'Progress',
                  'View',
                ].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(q.isLoading || q.isError || !rows.length) && (
                <Empty
                  cols={9}
                  text={
                    q.isLoading ? 'Loading…' : q.isError ? toApiError(q.error).message : 'Nothing'
                  }
                />
              )}
              {rows.map((r, i) => (
                <tr key={`${r.spocId}${i}`}>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="font-semibold">{r.name ?? '—'}</td>
                  <td>{r.designation ?? '—'}</td>
                  <td className="font-semibold">{r.client ?? '—'}</td>
                  <td>{r.category ?? '—'}</td>
                  <td>{r.email ?? '—'}</td>
                  <td>{r.subject ?? '—'}</td>
                  <td>
                    {r.campaign ? (
                      <CampaignLink id={r.campaign.id} name={r.campaign.name} />
                    ) : (
                      `${JOB[r.status] ?? r.status}${r.note ? ` — ${r.note}` : ''}`
                    )}
                  </td>
                  <td>
                    <PreviewButton id={r.templateId} onOpen={setView} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {view && <SavedTemplateView id={view} onClose={() => setView(null)} />}
      </DialogContent>
    </Dialog>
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
  const num = (v: number, set: (n: number) => void) => (
    <input
      type="number"
      min={0}
      className={CONTROL}
      value={v}
      disabled={ro}
      onChange={e => set(Number(e.target.value) || 0)}
    />
  );
  return (
    <div className="grid max-w-5xl gap-x-5 gap-y-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <SectionHead>
          Auto create &amp; assign{' '}
          <small className="text-[11px] font-normal tracking-normal normal-case">
            one campaign per sales person (only the SPOCs picked for that person — never mixed) ·
            never on Saturday, Sunday or a public holiday
          </small>
        </SectionHead>
        <div className={BAR}>
          <Field label="Start at" hint="IST, working days">
            <input
              type="time"
              className={CONTROL}
              value={autoAt}
              disabled={ro}
              onChange={e => setAutoAt(e.target.value)}
            />
          </Field>
          <Field label="Total SPOCs" hint="(0 = no total; else shared equally)">
            {num(totalCap, setTotalCap)}
          </Field>
          <Field label="SPOCs per sales person">{num(perSales, setPerSales)}</Field>
          <Field label="SPOCs per client">{num(perClient, setPerClient)}</Field>
          <Field label="Claude model">
            <select
              className={CONTROL}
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
          </Field>
          {!ro && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-9"
                disabled={save.isPending}
                onClick={() => save.mutate({})}
              >
                Save settings
              </Button>
              <Button
                size="sm"
                className={cn(cfg.autopilot ? PICK_BTN : GO_BTN, 'h-9')}
                disabled={save.isPending}
                onClick={() => save.mutate({ autopilot: !cfg.autopilot })}
              >
                {cfg.autopilot ? '■ Switch auto pilot off' : '▶ Switch auto pilot on (as me)'}
              </Button>
            </>
          )}
        </div>
        <p className="mt-2">
          <b>Auto pilot:</b>{' '}
          {cfg.autopilot ? (
            <b className="text-emerald-700 dark:text-emerald-400">
              ON — runs as {cfg.autopilotByName ?? '?'} (their Claude key and sender mailboxes)
            </b>
          ) : (
            <b>off</b>
          )}
          . Each working day from that time it picks the SPOCs, writes their mails, and once they
          are written creates one campaign per sales person (for the same day, or the next working
          day after 17:00) and sends them for approval.
          {cfg.lastPilotDay && ` Last run ${cfg.lastPilotDay}: ${cfg.lastPilotNote ?? ''}`}
        </p>
      </div>
      <div className="space-y-1">
        <SectionHead>Client size bands</SectionHead>
        <textarea
          aria-label="Client size bands"
          className={cn(CONTROL, 'h-36 py-2 font-mono')}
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
        <SectionHead>Sales people ({sales.length})</SectionHead>
        <div className="flex flex-wrap gap-1">
          {sales.map(s => (
            <span key={s.id} className={CHIP}>
              {s.name}
              {!ro && (
                <button
                  type="button"
                  aria-label={`Remove ${s.name}`}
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
    </div>
  );
}
