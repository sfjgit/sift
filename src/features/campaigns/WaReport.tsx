// File: WaReport.tsx
// Path: src/features/campaigns/WaReport.tsx
//
// G5 — CASPA's WhatsApp Report (view_spoc_csr_dashboard.php waRepOverlay: waRepLoad / waRepRender0 / waRepExportCsv;
// server ?api=wa_report → GET /spocs/wa-report). Filters at the top (dates, message, sent by, result, search,
// campaign, template, step), the result cards (click one to filter), then every message: when, contact, client,
// number, message (+ text), campaign, step, BU / service line, sender, result (failure reason, delivered / read time;
// "sent" with no report for 24 hours = probably not received), the reply. A contact or a reply opens the WhatsApp
// history. 📥 Excel (CSV) for the people who may export (admins), as CASPA.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api, toApiError } from '@/lib/api/client';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { MessageLogDialog } from './MessageLog';
import { cleanParams } from './WhatsAppHub';

type State = 'sent' | 'delivered' | 'read' | 'replied' | 'failed';
interface Row {
  id: string;
  rawAt: string;
  day: string;
  spocId: string;
  name: string;
  designation: string;
  org: string;
  number: string;
  message: string;
  template: string;
  campaign: string;
  campaignId: string;
  bu: string;
  serviceLine: string;
  text: string;
  sentBy: string;
  state: State;
  deliveredAt: string | null;
  readAt: string | null;
  failure: string;
  replyAt: string | null;
  replyText: string;
  step: 'first' | 'followup' | 'retry';
  stepN: number;
}
type Facet = { name: string; n: number };
interface Report {
  by: string;
  me: string;
  canExport: boolean;
  truncated: boolean;
  totals: Record<
    'messages' | 'contacts' | 'delivered' | 'read' | 'replied' | 'failed' | 'pending',
    number
  >;
  facets: {
    messages: Facet[];
    campaigns: Facet[];
    templates: Facet[];
    senders: { id: string; name: string; n: number }[];
  };
  rows: Row[];
}
export type WaRepFilters = {
  from: string;
  to: string;
  msg: string;
  by: string;
  res: '' | State;
  q: string;
  camp: string;
  tpl: string;
  step: '' | Row['step'];
};
export const NO_REP_FILTERS: WaRepFilters = {
  from: '',
  to: '',
  msg: '',
  by: '',
  res: '',
  q: '',
  camp: '',
  tpl: '',
  step: '',
};

/** CASPA WA_REP_STATE */
const STATE: Record<State | 'stale', { word: string; icon: string; cls: string }> = {
  sent: { word: 'Sent · waiting for delivery', icon: '✓', cls: 'bg-amber-50 text-amber-800' },
  delivered: { word: 'Delivered', icon: '✓✓', cls: 'bg-emerald-50 text-emerald-800' },
  read: { word: 'Read', icon: '✓✓', cls: 'bg-sky-50 text-sky-800' },
  replied: { word: 'Replied', icon: '↩', cls: 'bg-violet-50 text-violet-800' },
  failed: { word: 'Not delivered', icon: '!', cls: 'bg-red-50 text-red-800' },
  stale: {
    word: 'No delivery report: probably not received',
    icon: '⚠',
    cls: 'bg-orange-50 text-orange-800',
  },
};
const CARDS: [keyof Report['totals'], string, '' | State | null][] = [
  ['messages', 'Messages sent', ''],
  ['contacts', 'Contacts', null],
  ['delivered', 'Delivered', 'delivered'],
  ['read', 'Read', 'read'],
  ['replied', 'Replied', 'replied'],
  ['failed', 'Not delivered', 'failed'],
  ['pending', 'Waiting', 'sent'],
];
const PAGE = 50;

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function WaReportPane({
  params,
  initial,
}: {
  params: Record<string, unknown>;
  initial?: Partial<WaRepFilters>;
}) {
  const [f, setF] = useState<WaRepFilters>({ ...NO_REP_FILTERS, ...initial });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const set = (p: Partial<WaRepFilters>) => (setF(x => ({ ...x, ...p })), setPage(1));
  const qp = useMemo(() => {
    const extra = Object.fromEntries(
      Object.entries({
        waFrom: f.from,
        waTo: f.to,
        waMsg: f.msg,
        waBy: f.by,
        waRes: f.res,
        waQ: f.q,
        waCamp: f.camp,
        waTpl: f.tpl,
        waStep: f.step,
      }).filter(([, v]) => v)
    );
    return { ...cleanParams(params), ...extra };
  }, [params, f]);
  const rep = useQuery({
    queryKey: ['wa-report', qp],
    queryFn: () => api.get<Report>('/spocs/wa-report', qp),
  });
  const d = rep.data;
  const loadedAt = rep.dataUpdatedAt; // "no report for 24 hours" is measured from when the report was loaded
  const rows = d?.rows ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const part = rows.slice((page - 1) * PAGE, page * PAGE);
  const anyFilter = Object.values(f).some(Boolean);

  function exportCsv() {
    const head = [
      'Date & time',
      'Contact',
      'Designation',
      'Client',
      'Number',
      'Message',
      'Template',
      'Campaign',
      'Step',
      'BU / service line',
      'Sent by',
      'Result',
      'Delivered',
      'Read',
      'Failure',
      'Reply at',
      'Reply',
    ];
    const lines = rows.map(r =>
      [
        fmtDateTime(r.rawAt),
        r.name,
        r.designation,
        r.org,
        r.number,
        r.message,
        r.template,
        r.campaign,
        r.step === 'followup' ? `Follow-up ${r.stepN}` : r.step,
        [r.bu, r.serviceLine].filter(Boolean).join(' / '),
        r.sentBy,
        STATE[r.state].word,
        r.deliveredAt ? fmtDateTime(r.deliveredAt) : '',
        r.readAt ? fmtDateTime(r.readAt) : '',
        r.failure,
        r.replyAt ? fmtDateTime(r.replyAt) : '',
        r.replyText,
      ]
        .map(csvCell)
        .join(',')
    );
    const blob = new Blob(['\ufeff' + [head.map(csvCell).join(','), ...lines].join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `whatsapp-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const sel = 'h-7 max-w-[220px] rounded border bg-background px-2';
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col">
          From
          <input
            type="date"
            className={sel}
            value={f.from}
            onChange={e => set({ from: e.target.value })}
          />
        </label>
        <label className="flex flex-col">
          To
          <input
            type="date"
            className={sel}
            value={f.to}
            onChange={e => set({ to: e.target.value })}
          />
        </label>
        <label className="flex flex-col">
          Message
          <select className={sel} value={f.msg} onChange={e => set({ msg: e.target.value })}>
            <option value="">All messages</option>
            {d?.facets.messages.map(m => (
              <option key={m.name} value={m.name}>
                {m.name} ({fmtNumber(m.n)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col">
          Sent by
          <select className={sel} value={f.by} onChange={e => set({ by: e.target.value })}>
            {d?.canExport ? (
              <>
                <option value="">Everyone</option>
                <option value="mine">Me</option>
                <option value="contacts">My SPOCs (anyone sent)</option>
                {d.facets.senders.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({fmtNumber(s.n)})
                  </option>
                ))}
              </>
            ) : (
              <>
                <option value="">Me</option>
                <option value="contacts">My SPOCs (anyone sent)</option>
              </>
            )}
          </select>
        </label>
        <label className="flex flex-col">
          Result
          <select
            className={sel}
            value={f.res}
            onChange={e => set({ res: e.target.value as WaRepFilters['res'] })}
          >
            <option value="">Any result</option>
            <option value="sent">Waiting</option>
            <option value="delivered">Delivered</option>
            <option value="read">Read</option>
            <option value="replied">Replied</option>
            <option value="failed">Not delivered</option>
          </select>
        </label>
        <label className="flex flex-col">
          Campaign
          <select className={sel} value={f.camp} onChange={e => set({ camp: e.target.value })}>
            <option value="">All campaigns</option>
            {d?.facets.campaigns.map(m => (
              <option key={m.name} value={m.name}>
                {m.name} ({fmtNumber(m.n)})
              </option>
            ))}
          </select>
        </label>
        {!!d?.facets.templates.length && (
          <label className="flex flex-col">
            Template
            <select className={sel} value={f.tpl} onChange={e => set({ tpl: e.target.value })}>
              <option value="">All templates</option>
              {d.facets.templates.map(m => (
                <option key={m.name} value={m.name}>
                  {m.name} ({fmtNumber(m.n)})
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col">
          Step
          <select
            className={sel}
            value={f.step}
            onChange={e => set({ step: e.target.value as WaRepFilters['step'] })}
          >
            <option value="">Any step</option>
            <option value="first">First message</option>
            <option value="followup">Follow-up</option>
            <option value="retry">Retry</option>
          </select>
        </label>
        <label className="flex flex-col">
          Search
          <input
            type="search"
            className={sel}
            placeholder="Name, client, number"
            value={f.q}
            onChange={e => set({ q: e.target.value })}
          />
        </label>
        {anyFilter && (
          <Button size="sm" variant="ghost" onClick={() => set(NO_REP_FILTERS)}>
            Clear
          </Button>
        )}
        <span className="ml-auto flex gap-1">
          {d?.canExport && !!rows.length && (
            <Button
              size="sm"
              variant="outline"
              onClick={exportCsv}
              title="Every message listed, for Excel"
            >
              📥 Excel
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => void rep.refetch()}>
            ↻
          </Button>
        </span>
      </div>

      {rep.isError && <p className="text-destructive">{toApiError(rep.error).message}</p>}
      <div className="flex flex-wrap gap-1.5">
        {CARDS.map(([k, label, res]) => (
          <button
            key={k}
            type="button"
            disabled={res === null}
            className={`rounded border px-3 py-1 text-left ${res !== null && f.res === res ? 'border-primary bg-primary/10' : res !== null ? 'hover:bg-muted' : ''}`}
            onClick={() => res !== null && set({ res })}
          >
            <div className="text-muted-foreground">{label}</div>
            <b className="text-base">{d ? fmtNumber(d.totals[k]) : '…'}</b>
            {d && k !== 'messages' && k !== 'contacts' && d.totals.messages > 0 && (
              <span className="ml-1 text-muted-foreground">
                {Math.round((d.totals[k] * 100) / d.totals.messages)}%
              </span>
            )}
          </button>
        ))}
      </div>
      {d?.truncated && (
        <p className="text-muted-foreground">
          Large selection: only the newest 5,000 messages are listed. Narrow the filters for the
          full list (the cards count everything).
        </p>
      )}
      <div className="text-muted-foreground">
        Messages ({fmtNumber(rows.length)}) · click a contact or a reply for the WhatsApp history
      </div>
      <div className="crm-box crm-scroll max-h-[52vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Date &amp; time</th>
              <th>Contact</th>
              <th>Client</th>
              <th>Number</th>
              <th>Message</th>
              <th>Campaign</th>
              <th>Step</th>
              <th>BU / service line</th>
              <th>Sent by</th>
              <th>Result</th>
              <th>Reply</th>
            </tr>
          </thead>
          <tbody>
            {(rep.isLoading || !rows.length) && (
              <tr>
                <td colSpan={11} className="py-6 text-center text-muted-foreground">
                  {rep.isLoading ? 'Loading…' : 'No WhatsApp messages match these filters'}
                </td>
              </tr>
            )}
            {part.map(r => {
              const stale = r.state === 'sent' && loadedAt - Date.parse(r.rawAt) > 24 * 3600 * 1000;
              const st = STATE[stale ? 'stale' : r.state];
              const showText = open.has(r.id);
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(r.rawAt)}</td>
                  <td>
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      title="Open the WhatsApp history"
                      onClick={() => setHist({ id: r.spocId, name: r.name })}
                    >
                      {r.name || '-'}
                    </button>
                    {r.designation && (
                      <div className="text-[10px] text-muted-foreground">{r.designation}</div>
                    )}
                  </td>
                  <td>{r.org || '-'}</td>
                  <td className="whitespace-nowrap font-mono">{r.number}</td>
                  <td className="min-w-[170px]">
                    {r.message}
                    {r.template && (
                      <div className="text-[10px] text-muted-foreground">{r.template}</div>
                    )}
                    {r.text && (
                      <button
                        type="button"
                        className="block text-[10px] text-sky-700 hover:underline"
                        onClick={() =>
                          setOpen(s => {
                            const n = new Set(s);
                            if (n.has(r.id)) n.delete(r.id);
                            else n.add(r.id);
                            return n;
                          })
                        }
                      >
                        {showText ? 'hide text' : 'show text'}
                      </button>
                    )}
                    {showText && (
                      <div className="mt-1 max-w-sm whitespace-pre-wrap rounded bg-muted/50 p-1 text-[11px]">
                        {r.text}
                      </div>
                    )}
                  </td>
                  <td className="min-w-[150px]">
                    {r.campaignId ? (
                      <Link className="hover:underline" href={`/campaigns/${r.campaignId}`}>
                        {r.campaign}
                      </Link>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {r.step === 'retry' ? (
                      <span className="rounded bg-red-50 px-1 text-red-800">↻ Retry</span>
                    ) : r.step === 'followup' ? (
                      <span className="rounded bg-orange-50 px-1 text-orange-800">
                        Follow-up {r.stepN}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">First</span>
                    )}
                  </td>
                  <td>{[r.bu, r.serviceLine].filter(Boolean).join(' / ') || '-'}</td>
                  <td>{r.sentBy}</td>
                  <td className="min-w-[180px] max-w-[340px]">
                    <span className={`rounded-full px-1.5 py-0.5 ${st.cls}`}>
                      {st.icon} {st.word}
                    </span>
                    {r.state === 'failed'
                      ? r.failure && (
                          <div className="mt-0.5 text-[10px] text-muted-foreground">
                            {r.failure}
                          </div>
                        )
                      : (r.readAt || r.deliveredAt) && (
                          <div className="mt-0.5 text-[10px] text-muted-foreground">
                            {r.readAt
                              ? `read ${fmtDateTime(r.readAt)}`
                              : `delivered ${fmtDateTime(r.deliveredAt!)}`}
                          </div>
                        )}
                  </td>
                  <td className="max-w-[260px]">
                    {r.replyAt && (
                      <button
                        type="button"
                        className="text-left hover:underline"
                        title="Open the reply in the WhatsApp history"
                        onClick={() => setHist({ id: r.spocId, name: r.name })}
                      >
                        <div className="text-[10px] text-muted-foreground">
                          {fmtDateTime(r.replyAt)}
                        </div>
                        {r.replyText || '(a picture, a file or a button)'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > PAGE && (
        <div className="flex items-center gap-2">
          <span>
            Showing {fmtNumber((page - 1) * PAGE + 1)}–
            {fmtNumber(Math.min(page * PAGE, rows.length))} of {fmtNumber(rows.length)}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
          >
            ← Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage(p => p + 1)}
          >
            Next →
          </Button>
        </div>
      )}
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
