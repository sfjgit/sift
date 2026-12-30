// File: WaReport.tsx
// Path: src/features/campaigns/WaReport.tsx
//
// G5 — CASPA's WhatsApp Report (view_spoc_csr_dashboard.php waRepOverlay: waRepLoad / waRepRender0 / waRepExportCsv;
// server ?api=wa_report → GET /spocs/wa-report). Filters at the top (dates, message, sent by, result, search,
// campaign, template, step), the result cards (click one to filter), then every message: when, contact, client,
// number, message (+ text), campaign, step, BU / service line, sender, result (failure reason, delivered / read time;
// "sent" with no report for 24 hours = probably not received), the reply. A contact or a reply opens the WhatsApp
// history. 📥 Export CSV for the people who may export (admins), as CASPA.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { CONTROL, Field } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { api, toApiError } from '@/lib/api/client';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MessageLogDialog } from './MessageLog';
import { WaCards, WaListHead } from './WaCards';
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
/** the first and last day of a month ("2026-12") */
const monthDays = (m: string): [string, string] => {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  return [`${m}-01`, `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, '0')}`];
};
const PAGE = 50;
const NO_PARAMS: Record<string, unknown> = {};

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/** a filter list made from the messages themselves, with how many each has */
function FacetField({
  label,
  all,
  value,
  items,
  onChange,
}: {
  label: string;
  all: string;
  value: string;
  items: Facet[] | undefined;
  onChange: (v: string) => void;
}) {
  const known = (items ?? []).some(m => m.name === value);
  return (
    <Field label={label} className="max-w-60">
      <select className={CONTROL} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{all}</option>
        {value && !known && <option value={value}>{value}</option>}
        {(items ?? []).map(m => (
          <option key={m.name} value={m.name}>
            {m.name} ({fmtNumber(m.n)})
          </option>
        ))}
      </select>
    </Field>
  );
}

export function WaReportPane({
  params: hubParams,
  initial,
  campaign,
  onLeaveCampaign,
}: {
  params: Record<string, unknown>;
  initial?: Partial<WaRepFilters>;
  /** opened from the Email → WhatsApp Report: this campaign's messages, without the dashboard's filters,
   *  so the list has as many messages as the number that was clicked */
  campaign?: string | undefined;
  onLeaveCampaign?: () => void;
}) {
  const params = campaign ? NO_PARAMS : hubParams;
  const [f, setF] = useState<WaRepFilters>({ ...NO_REP_FILTERS, ...initial });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  const [text, setText] = useState('');
  const [q] = useDebounce(text.trim(), 350);
  const set = (p: Partial<WaRepFilters>) => (setF(x => ({ ...x, ...p })), setPage(1));
  /** one day picked in Day: the dates and the days it was picked from, to go back to "All days" */
  const [oneDay, setBack] = useState<{ from: string; to: string; days: string[] } | null>(null);
  const dates = (p: { from?: string; to?: string }) => (setBack(null), set(p));
  const qp = useMemo(() => {
    const extra = Object.fromEntries(
      Object.entries({
        waFrom: f.from,
        waTo: f.to,
        waMsg: f.msg,
        waBy: f.by,
        waRes: f.res,
        waQ: q,
        waCamp: f.camp,
        waTpl: f.tpl,
        waStep: f.step,
      }).filter(([, v]) => v)
    );
    return { ...cleanParams(params), ...extra };
  }, [params, f, q]);
  const rep = useQuery({
    queryKey: ['wa-report', qp],
    queryFn: () => api.get<Report>('/spocs/wa-report', qp),
    placeholderData: keepPreviousData, // the filter lists and cards don't blank out on a change
  });
  const d = rep.data;
  const loadedAt = rep.dataUpdatedAt; // "no report for 24 hours" is measured from when the report was loaded
  const rows = d?.rows ?? [];
  const days = oneDay?.days ?? [...new Set(rows.map(r => r.day))];
  const month =
    f.from && f.to && monthDays(f.from.slice(0, 7)).join() === `${f.from},${f.to}`
      ? f.from.slice(0, 7)
      : '';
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

  return (
    <div className="space-y-2.5">
      {campaign && (
        <p className="rounded-md border bg-muted/50 px-3 py-2">
          Every message of <b>{campaign}</b>, whatever the dashboard is filtered on.{' '}
          <button
            type="button"
            className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
            onClick={onLeaveCampaign}
          >
            Show all campaigns
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
        <Field label="Month">
          <input
            type="month"
            className={CONTROL}
            title="Pick a month: From / To are set to its first and last day"
            value={month}
            onChange={e => {
              const [from, to] = e.target.value ? monthDays(e.target.value) : ['', ''];
              dates({ from, to });
            }}
          />
        </Field>
        <Field label="From">
          <input
            type="date"
            className={CONTROL}
            value={f.from}
            onChange={e => dates({ from: e.target.value })}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={CONTROL}
            value={f.to}
            onChange={e => dates({ to: e.target.value })}
          />
        </Field>
        <Field label="Show" className="max-w-52">
          <select
            className={CONTROL}
            title="My sends: what you sent. My SPOCs: every message to your SPOCs, whoever sent it"
            value={f.by}
            onChange={e => set({ by: e.target.value })}
          >
            {d?.canExport ? (
              <>
                <option value="">Everyone</option>
                <option value="mine">My sends</option>
                <option value="contacts">My SPOCs (anyone sent)</option>
                {d.facets.senders.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({fmtNumber(s.n)})
                  </option>
                ))}
              </>
            ) : (
              <>
                <option value="">My sends</option>
                <option value="contacts">My SPOCs (anyone sent)</option>
              </>
            )}
          </select>
        </Field>
        <FacetField
          label="Message"
          all="All messages"
          value={f.msg}
          items={d?.facets.messages}
          onChange={msg => set({ msg })}
        />
        <FacetField
          label="Campaign"
          all="All campaigns"
          value={f.camp}
          items={d?.facets.campaigns}
          onChange={camp => set({ camp })}
        />
        <FacetField
          label="Template"
          all="All templates"
          value={f.tpl}
          items={d?.facets.templates}
          onChange={tpl => set({ tpl })}
        />
        <Field label="Day">
          <select
            className={CONTROL}
            value={oneDay ? f.from : ''}
            onChange={e => {
              const day = e.target.value;
              if (day) {
                setBack(oneDay ?? { from: f.from, to: f.to, days });
                set({ from: day, to: day });
              } else if (oneDay) dates({ from: oneDay.from, to: oneDay.to });
            }}
          >
            <option value="">All days</option>
            {days.map(x => (
              <option key={x} value={x}>
                {fmtDate(x)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Step">
          <select
            className={CONTROL}
            title="First message = the first WhatsApp the contact got · Follow-up = a later, different message or campaign · Retry = the same message sent again after it failed"
            value={f.step}
            onChange={e => set({ step: e.target.value as WaRepFilters['step'] })}
          >
            <option value="">All steps</option>
            <option value="first">First messages</option>
            <option value="followup">Follow-ups</option>
            <option value="retry">Retries (failed, sent again)</option>
          </select>
        </Field>
        <Field label="Result">
          <select
            className={CONTROL}
            value={f.res}
            onChange={e => set({ res: e.target.value as WaRepFilters['res'] })}
          >
            <option value="">All results</option>
            <option value="sent">Waiting (sent, not delivered yet)</option>
            <option value="delivered">Delivered (incl. read and replied)</option>
            <option value="read">Read (incl. replied)</option>
            <option value="replied">Replied</option>
            <option value="failed">Not delivered</option>
          </select>
        </Field>
        <Field label="Contact">
          <input
            type="search"
            className={CONTROL}
            placeholder="name, client, number"
            value={text}
            onChange={e => (setText(e.target.value), setPage(1))}
          />
        </Field>
        <Button
          variant="outline"
          className="h-9 rounded-full text-xs"
          disabled={!anyFilter && !text}
          onClick={() => (setBack(null), setText(''), set(NO_REP_FILTERS))}
        >
          ↺ Reset
        </Button>
        {d?.canExport && !!rows.length && (
          <Button
            variant="outline"
            className="h-9 text-xs"
            onClick={exportCsv}
            title="Every message listed, for Excel"
          >
            📥 Export CSV
          </Button>
        )}
      </div>

      {rep.isError && <p className="text-destructive">{toApiError(rep.error).message}</p>}
      <div
        aria-busy={rep.isFetching}
        className={cn('space-y-2.5', rep.isPlaceholderData && 'opacity-50')}
      >
        <WaCards t={d?.totals} on={f.res} onPick={res => set({ res })} />
        {d?.truncated && (
          <p className="text-muted-foreground">
            Large selection: only the newest 5,000 messages are listed. Narrow the filters for the
            full list (the cards count everything).
          </p>
        )}
        <WaListHead
          title={`Messages (${fmtNumber(rows.length)})`}
          hint="Click a contact or a reply for the WhatsApp history."
        />
        <div className="crm-box crm-scroll max-h-[60vh]">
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
                const stale =
                  r.state === 'sent' && loadedAt - Date.parse(r.rawAt) > 24 * 3600 * 1000;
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
