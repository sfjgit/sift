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
import { fmtNumber } from '@/lib/format';
import { CampaignDetailDialog } from './CampaignDetail';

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

const COLS: { key: keyof HistoryRow; label: string; num?: boolean }[] = [
  { key: 'name', label: 'Campaign' },
  { key: 'date', label: 'Date' },
  { key: 'time', label: 'Time' },
  { key: 'category', label: 'Category' },
  { key: 'template', label: 'Template' },
  { key: 'type', label: 'Type' },
  { key: 'createdBy', label: 'Created By' },
  { key: 'clients', label: 'Clients', num: true },
  { key: 'spocs', label: 'SPOCs', num: true },
  { key: 'sent', label: 'Mails Sent', num: true },
  { key: 'pending', label: 'Pending', num: true },
];

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function CampaignHistoryDialog({ onClose }: { onClose: () => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<string | null>(null);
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

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>📜 Campaign History</DialogTitle>
          <DialogDescription>
            Email campaigns, newest first, counted over the SPOCs you can see. Click a campaign for
            its clients and SPOCs with their mail status.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
            From
            <Input
              type="date"
              className="h-8 w-36"
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
            To
            <Input
              type="date"
              className="h-8 w-36"
              value={to}
              onChange={e => setTo(e.target.value)}
            />
          </label>
          <Input
            value={find}
            onChange={e => setFind(e.target.value)}
            placeholder="Campaign, category, template, creator…"
            className="h-8 w-64"
          />
          <span className="text-xs text-muted-foreground">
            {fmtNumber(rows.length)} campaigns · {fmtNumber(total('spocs'))} SPOCs ·{' '}
            {fmtNumber(total('sent'))} mailed · {fmtNumber(total('pending'))} pending
          </span>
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
        <div className="crm-box crm-scroll max-h-[60vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-8">#</th>
                {COLS.map(c => (
                  <th key={c.key} className={c.num ? 'text-right' : undefined}>
                    {c.label}
                  </th>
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
                      className="text-primary hover:underline"
                      onClick={() => setOpen(r.id)}
                    >
                      {r.name}
                    </button>
                  </td>
                  <td className="whitespace-nowrap">{r.date ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.time?.slice(0, 5) ?? '—'}</td>
                  <td>{r.category ?? '—'}</td>
                  <td className="max-w-48 truncate" title={r.template ?? ''}>
                    {r.template ?? '—'}
                  </td>
                  <td>{r.type ?? '—'}</td>
                  <td className="whitespace-nowrap">{r.createdBy}</td>
                  <td className="text-right tabular">{fmtNumber(r.clients)}</td>
                  <td className="text-right tabular">{fmtNumber(r.spocs)}</td>
                  <td
                    className="text-right tabular"
                    title={`${fmtNumber(r.mails)} mails in all stages`}
                  >
                    {fmtNumber(r.sent)}
                  </td>
                  <td className="text-right tabular">{fmtNumber(r.pending)}</td>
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
        {open && <CampaignDetailDialog campaignId={open} onClose={() => setOpen(null)} />}
      </DialogContent>
    </Dialog>
  );
}
