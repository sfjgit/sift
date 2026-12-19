// File: SenderReport.tsx
// Path: src/features/campaigns/SenderReport.tsx
//
// CASPA's 📤 Sender Report (view_spoc_csr_dashboard.php sender_report / sender_report_list):
// the mails behind the workspace filters, grouped by sender DOMAIN or sender EMAIL — Mails, Campaigns,
// Delivered, Opened, Clicked, Bounced, Dropped (each with its % of mails) — filtered by a day, a month
// or a range, client category and designation. Any number opens the mails behind it.

'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { spocsApi } from '@/lib/api/endpoints';
import { useLookups } from '@/hooks/queries';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MailContentButton } from './TemplatePreview';

const METRICS = [
  { key: 'total', label: 'Mails' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'opened', label: 'Opened' },
  { key: 'clicked', label: 'Clicked' },
  { key: 'bounced', label: 'Bounced' },
  { key: 'dropped', label: 'Dropped' },
] as const;
type Metric = (typeof METRICS)[number]['key'];

interface SenderRow extends Record<Metric, number> {
  k: string;
  campaigns: number;
}
interface SenderReportData {
  rows: SenderRow[];
  group: 'domain' | 'email';
  campaignsTotal: number;
  clientsTotal: number;
  spocsTotal: number;
}
interface SenderMail {
  spocId: string;
  name: string;
  designation: string | null;
  client: { id: string; name: string } | null;
  category: string | null;
  campaign: { id: string; name: string };
  status: string;
  sentAt: string | null;
  lastEventAt: string | null;
  sender: string | null;
  sentTo: string | null;
}

type DateMode = 'all' | 'day' | 'month' | 'range';
const SELECT =
  'h-8 rounded-md border bg-card px-1.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '');
const ist = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

/** the day/month/range picker → from/to (YYYY-MM-DD, India days) */
function dateRange(mode: DateMode, day: string, month: string, from: string, to: string) {
  if (mode === 'day' && day) return { from: day, to: day };
  if (mode === 'month' && month) {
    const [y, m] = month.split('-').map(Number) as [number, number];
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
  }
  if (mode === 'range') return { from: from || undefined, to: to || undefined };
  return {};
}

export function SenderReportDialog({
  params,
  onClose,
}: {
  /** the workspace's list params (every filter) */
  params: object;
  onClose: () => void;
}) {
  const [group, setGroup] = useState<'domain' | 'email'>('domain');
  const [mode, setMode] = useState<DateMode>('all');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [srCat, setSrCat] = useState('');
  const [srDes, setSrDes] = useState('');
  const [drill, setDrill] = useState<{ key: string; metric: Metric } | null>(null);

  const query = useMemo(
    () => ({
      ...params,
      group,
      ...dateRange(mode, day, month, from, to),
      srCat: srCat || undefined,
      srDes: srDes || undefined,
    }),
    [params, group, mode, day, month, from, to, srCat, srDes]
  );
  const q = useQuery({
    queryKey: ['spocs', 'sender-report', query],
    queryFn: () => api.get<SenderReportData>('/spocs/sender-report', query),
  });
  const cats = useQuery({
    queryKey: ['spocs', 'facet', 'clientCategoryId', params],
    queryFn: () => spocsApi.facet({ ...params, key: 'clientCategoryId' }),
    staleTime: 60_000,
  });
  const desigs = useQuery({
    queryKey: ['spocs', 'facet', 'desig', params],
    queryFn: () => spocsApi.facet({ ...params, key: 'desig' }),
    staleTime: 60_000,
  });

  const catLabels = useLookups('CLIENT_CATEGORY');
  const catName = (id: string) => catLabels.data?.find(c => c.id === id)?.label ?? id;
  const rows = q.data?.rows ?? [];
  const sum = (m: Metric | 'campaigns') => rows.reduce((a, r) => a + r[m], 0);
  const keyLabel = group === 'domain' ? 'Sender domain' : 'Sender email';

  const download = () => {
    const head = [keyLabel, 'Campaigns', ...METRICS.map(m => m.label)];
    const lines = [
      head.join(','),
      ...rows.map(r => [r.k, r.campaigns, ...METRICS.map(m => r[m.key])].join(',')),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `sender-report-${group}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cell = (key: string, metric: Metric, n: number, of: number) =>
    n ? (
      <button
        type="button"
        className="text-primary tabular hover:underline"
        onClick={() => setDrill({ key, metric })}
      >
        {fmtNumber(n)}
        {metric !== 'total' && (
          <span className="ml-1 text-[10px] text-muted-foreground">{pct(n, of)}</span>
        )}
      </button>
    ) : (
      <span className="text-muted-foreground">0</span>
    );

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>📤 Sender Report</DialogTitle>
          <DialogDescription>
            Mails sent to the SPOCs in your current filters, by the address they were sent from. One
            mail = one SPOC in one campaign, at its latest status. Click any number for the mails
            behind it.
          </DialogDescription>
        </DialogHeader>
        {drill ? (
          <SenderMails
            query={{ ...query, key: drill.key, metric: drill.metric }}
            title={`${drill.key || 'All senders'} · ${METRICS.find(m => m.key === drill.metric)?.label}`}
            onBack={() => setDrill(null)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2 text-xs">
              <div className="flex overflow-hidden rounded-md border">
                {(['domain', 'email'] as const).map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGroup(g)}
                    className={cn(
                      'px-2.5 py-1.5',
                      group === g ? 'bg-primary text-primary-foreground' : 'bg-card'
                    )}
                  >
                    By {g}
                  </button>
                ))}
              </div>
              <select
                value={mode}
                onChange={e => setMode(e.target.value as DateMode)}
                className={SELECT}
              >
                <option value="all">Any time</option>
                <option value="day">On a day</option>
                <option value="month">In a month</option>
                <option value="range">Date range</option>
              </select>
              {mode === 'day' && (
                <Input
                  type="date"
                  className="h-8 w-36"
                  value={day}
                  onChange={e => setDay(e.target.value)}
                />
              )}
              {mode === 'month' && (
                <Input
                  type="month"
                  className="h-8 w-36"
                  value={month}
                  onChange={e => setMonth(e.target.value)}
                />
              )}
              {mode === 'range' && (
                <>
                  <Input
                    type="date"
                    className="h-8 w-36"
                    value={from}
                    onChange={e => setFrom(e.target.value)}
                  />
                  <span className="self-center">to</span>
                  <Input
                    type="date"
                    className="h-8 w-36"
                    value={to}
                    onChange={e => setTo(e.target.value)}
                  />
                </>
              )}
              <select
                value={srCat}
                onChange={e => setSrCat(e.target.value)}
                className={cn(SELECT, 'max-w-48')}
              >
                <option value="">All client categories</option>
                {(cats.data ?? []).map(o => (
                  <option key={o.value} value={o.value}>
                    {catName(o.value)} ({fmtNumber(o.count)})
                  </option>
                ))}
              </select>
              <select
                value={srDes}
                onChange={e => setSrDes(e.target.value)}
                className={cn(SELECT, 'max-w-56')}
              >
                <option value="">All designations</option>
                {(desigs.data ?? [])
                  .filter(o => !o.value.startsWith('__'))
                  .map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label} ({fmtNumber(o.count)})
                    </option>
                  ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={download}
                disabled={!rows.length}
              >
                <Download /> CSV
              </Button>
            </div>
            {q.data && (
              <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span>
                  <b className="text-foreground tabular">{fmtNumber(q.data.campaignsTotal)}</b>{' '}
                  campaigns
                </span>
                <span>
                  <b className="text-foreground tabular">{fmtNumber(q.data.clientsTotal)}</b>{' '}
                  clients
                </span>
                <span>
                  <b className="text-foreground tabular">{fmtNumber(q.data.spocsTotal)}</b> SPOCs
                </span>
                <span>
                  <b className="text-foreground tabular">{fmtNumber(rows.length)}</b> senders
                </span>
              </div>
            )}
            <div className="crm-box crm-scroll max-h-[58vh]">
              <table className="crm-sheet">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th>{keyLabel}</th>
                    <th className="text-right">Campaigns</th>
                    {METRICS.map(m => (
                      <th key={m.key} className="text-right">
                        {m.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(q.isLoading || q.isError || !rows.length) && (
                    <tr>
                      <td
                        colSpan={METRICS.length + 2}
                        className="py-6 text-center text-muted-foreground"
                      >
                        {q.isLoading
                          ? 'Loading…'
                          : q.isError
                            ? 'Could not load.'
                            : 'No mails with a sender'}
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.k}>
                      <td className="font-medium">{r.k}</td>
                      <td className="text-right tabular">{fmtNumber(r.campaigns)}</td>
                      {METRICS.map(m => (
                        <td key={m.key} className="text-right">
                          {cell(r.k, m.key, r[m.key], r.total)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {rows.length > 1 && (
                  <tfoot>
                    <tr className="font-semibold">
                      <td>Total</td>
                      <td className="text-right tabular">—</td>
                      {METRICS.map(m => (
                        <td key={m.key} className="text-right">
                          {cell('', m.key, sum(m.key), sum('total'))}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SenderMails({
  query,
  title,
  onBack,
}: {
  query: object;
  title: string;
  onBack: () => void;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'sender-report', 'list', query],
    queryFn: () => api.get<SenderMail[]>('/spocs/sender-report/list', query),
  });
  const rows = q.data ?? [];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <b>{title}</b>
        <span className="text-xs text-muted-foreground">
          {fmtNumber(rows.length)} mails{rows.length === 2000 ? ' (latest 2,000)' : ''}
        </span>
      </div>
      <div className="crm-box crm-scroll max-h-[58vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8">#</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Client</th>
              <th>Category</th>
              <th>Campaign</th>
              <th>Status</th>
              <th>Sent</th>
              <th>Last event</th>
              <th>Sender</th>
              <th>Sent to</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <tr>
                <td colSpan={11} className="py-6 text-center text-muted-foreground">
                  {q.isLoading ? 'Loading…' : q.isError ? 'Could not load.' : 'No mails'}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={`${r.campaign.id}|${r.spocId}`}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td className="whitespace-nowrap">{r.name}</td>
                <td className="max-w-48 truncate" title={r.designation ?? ''}>
                  {r.designation ?? '—'}
                </td>
                <td className="max-w-56 truncate">
                  {r.client ? (
                    <Link
                      href={`/clients/${r.client.id}`}
                      className="text-primary hover:underline"
                      title={r.client.name}
                    >
                      {r.client.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{r.category ?? '—'}</td>
                <td className="max-w-56 truncate" title={r.campaign.name}>
                  {r.campaign.name}
                  <MailContentButton campaignId={r.campaign.id} spocId={r.spocId} />
                </td>
                <td>{r.status.toLowerCase()}</td>
                <td className="whitespace-nowrap">{ist(r.sentAt)}</td>
                <td className="whitespace-nowrap">{ist(r.lastEventAt)}</td>
                <td>{r.sender ?? '—'}</td>
                <td>{r.sentTo ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
