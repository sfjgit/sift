// File: CampaignHistory.tsx
// Path: src/features/campaigns/CampaignHistory.tsx
//
// CASPA 📜 Campaign History (campaign_history → campHistOverlay): every email campaign, newest first,
// with Date, Time, Category, Template, Type, Created By, Clients, SPOCs, Mails Sent, Pending — counted
// over the SPOCs you can see; your own campaigns unless you read all outreach. A row opens the
// campaign's clients + SPOCs with their mail status (CampaignDetailDialog).

'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { CONTROL, Field } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { FULLSCREEN_DIALOG } from '@/components/ui/dialog';
import { usePermissions } from '@/features/auth/usePermissions';
import { api } from '@/lib/api/client';
import { fmtDate, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CampaignDetailDialog, type SentFilter } from './CampaignDetail';
import { PaneShell } from './PaneShell';

interface HistoryRow {
  id: string;
  name: string;
  status: string;
  date: string | null;
  time: string | null;
  category: string | null;
  template: string | null;
  type: string | null;
  createdBy: string;
  clients: number;
  spocs: number;
  sent: number;
  mails: number;
  pending: number;
}

const COLS: { key: keyof HistoryRow; label: string }[] = [
  { key: 'name', label: 'Campaign' },
  { key: 'date', label: 'Date' },
  { key: 'time', label: 'Time' },
  { key: 'category', label: 'Category' },
  { key: 'template', label: 'Template' },
  { key: 'type', label: 'Type' },
  { key: 'createdBy', label: 'Created By' },
  { key: 'clients', label: 'Clients' },
  { key: 'spocs', label: 'SPOCs' },
  { key: 'sent', label: 'Mails Sent' },
  { key: 'pending', label: 'Pending' },
];

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function CampaignHistoryDialog({
  onClose,
  inline = false,
}: {
  onClose: () => void;
  /** inside the 📣 Campaigns hub instead of a dialog */
  inline?: boolean;
}) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<{
    id: string;
    tab: 'overview' | 'recipients';
    sent: SentFilter;
  } | null>(null);
  const { can } = usePermissions();
  const [limit, setLimit] = useState(100);
  const q = useQuery({
    queryKey: ['campaigns', 'history', from, to],
    queryFn: () =>
      api.get<HistoryRow[]>('/campaigns/history', {
        from: from || undefined,
        to: to || undefined,
      }),
  });
  const rows = useMemo(() => {
    const n = find.trim().toLowerCase();
    return (q.data ?? []).filter(
      r =>
        !n ||
        [r.name, r.category, r.template, r.createdBy].some(v => (v ?? '').toLowerCase().includes(n))
    );
  }, [q.data, find]);
  const total = (k: 'clients' | 'spocs' | 'sent' | 'pending') => rows.reduce((a, r) => a + r[k], 0);

  const download = () => {
    const lines = [
      COLS.map(c => c.label).join(','),
      ...rows.map(r => COLS.map(c => csvCell(r[c.key])).join(',')),
    ];
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `campaign-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const meta = `${fmtNumber(rows.length)} campaign${rows.length === 1 ? '' : 's'} · ${fmtNumber(total('spocs'))} SPOCs · ${fmtNumber(total('clients'))} clients${can('outreach.read') ? '' : ' · created by you'}`;
  /** a number of a row: the campaign's SPOCs behind it */
  const cell = (r: HistoryRow, n: number, sent: SentFilter, title?: string) => (
    <button
      type="button"
      title={title ?? `The SPOCs of ${r.name}`}
      onClick={() => setOpen({ id: r.id, tab: 'recipients', sent })}
      className="rounded-full bg-muted px-2.5 py-0.5 font-semibold text-amber-700 tabular hover:bg-amber-500/20 dark:text-amber-400"
    >
      {fmtNumber(n)}
    </button>
  );

  return (
    <PaneShell
      inline={inline}
      bare
      onClose={onClose}
      className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}
      title={<>📜 Campaign History</>}
      description={q.data ? meta : 'Every email campaign, newest first'}
    >
      <div className="flex flex-wrap items-end gap-2.5">
        <Field label="From">
          <input
            type="date"
            className={CONTROL}
            value={from}
            max={to || undefined}
            onChange={e => setFrom(e.target.value)}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={CONTROL}
            value={to}
            min={from || undefined}
            onChange={e => setTo(e.target.value)}
          />
        </Field>
        <Field label="Find" className="w-72">
          <input
            type="search"
            className={CONTROL}
            value={find}
            onChange={e => setFind(e.target.value)}
            placeholder="Campaign, category, template, creator…"
          />
        </Field>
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
      {inline && q.data && <p className="text-xs">{meta}</p>}
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8">#</th>
              {COLS.map(c => (
                <th key={c.key}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <tr>
                <td colSpan={COLS.length + 1} className="py-6 text-center text-muted-foreground">
                  {q.isLoading ? 'Loading…' : q.isError ? 'Could not load.' : 'No campaigns'}
                </td>
              </tr>
            )}
            {rows.slice(0, limit).map((r, i) => (
              <tr key={r.id}>
                <td className="text-muted-foreground">{i + 1}</td>
                <td className="max-w-72 truncate" title={r.name}>
                  <button
                    type="button"
                    className="font-semibold text-amber-700 hover:underline dark:text-amber-400"
                    onClick={() => setOpen({ id: r.id, tab: 'overview', sent: 'all' })}
                  >
                    {r.name}
                  </button>
                </td>
                <td className="whitespace-nowrap">{fmtDate(r.date)}</td>
                <td className="whitespace-nowrap">{r.time?.slice(0, 5) ?? '—'}</td>
                <td>{r.category ?? '—'}</td>
                <td className="max-w-48 truncate" title={r.template ?? ''}>
                  {r.template ?? '—'}
                </td>
                <td>{r.type ?? '—'}</td>
                <td className="whitespace-nowrap">{r.createdBy}</td>
                <td>{cell(r, r.clients, 'all')}</td>
                <td>{cell(r, r.spocs, 'all')}</td>
                <td>{cell(r, r.sent, 'sent', `${fmtNumber(r.mails)} mails in all stages`)}</td>
                <td>{cell(r, r.pending, 'pending')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <Button size="sm" variant="outline" onClick={() => setLimit(l => l + 200)}>
          Show more ({fmtNumber(rows.length - limit)} left)
        </Button>
      )}
      {open && (
        <CampaignDetailDialog
          campaignId={open.id}
          initialTab={open.tab}
          initialSent={open.sent}
          mine
          onClose={() => setOpen(null)}
        />
      )}
    </PaneShell>
  );
}
