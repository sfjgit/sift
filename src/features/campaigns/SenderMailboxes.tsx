// File: SenderMailboxes.tsx
// Path: src/features/campaigns/SenderMailboxes.tsx
//
// E5 — the sender mailboxes campaigns go out from (CASPA tbl_domain_data): who holds each one and for which
// business unit, service line and template type. Create & Assign (E4) spreads a campaign over its creator's
// mailboxes for that BU + line. Admins only. No password is kept in sift — n8n holds the sending credentials.

'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { UserPicker } from '@/components/pickers/pickers';
import { campaignAssignApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import type { SenderMailbox } from '@/types/campaignAssign';

// BU = customer type (B2B / B2G / B2I); CSR / KaaS / TaaS are service lines
const BUS = ['B2B', 'B2G', 'B2I'];
const LINES = ['CSR', 'KaaS', 'TaaS'];
const TYPES = ['generic', 'personal', 'both'];

function Sel({
  value,
  options,
  onChange,
  label,
  blank = '—',
}: {
  value: string | null;
  options: string[];
  onChange: (v: string | null) => void;
  label: string;
  blank?: string;
}) {
  return (
    <select
      aria-label={label}
      className="h-7 rounded-md border bg-background px-1"
      value={value ?? ''}
      onChange={e => onChange(e.target.value || null)}
    >
      <option value="">{blank}</option>
      {options.map(o => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

export function SenderMailboxesDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['campaign-assign', 'mailboxes'],
    queryFn: campaignAssignApi.mailboxes,
  });
  const [find, setFind] = useState('');
  const [line, setLine] = useState('');
  const [add, setAdd] = useState({
    email: '',
    ownerId: '' as string,
    businessUnit: 'B2B',
    serviceLine: 'CSR',
    templateType: 'generic',
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['campaign-assign'] });
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<SenderMailbox> }) =>
      campaignAssignApi.updateMailbox(id, body),
    onSuccess: refresh,
    onError: e => toast.error(toApiError(e).message),
  });
  const create = useMutation({
    mutationFn: () =>
      campaignAssignApi.addMailbox({
        email: add.email.trim(),
        ownerId: add.ownerId || null,
        businessUnit: add.businessUnit,
        serviceLine: add.serviceLine,
        templateType: add.templateType,
      }),
    onSuccess: () => {
      toast.success(`${add.email} added`);
      setAdd(a => ({ ...a, email: '' }));
      refresh();
    },
    onError: e => toast.error(toApiError(e).message),
  });

  const rows = useMemo(() => {
    const f = find.trim().toLowerCase();
    return (q.data ?? []).filter(
      r =>
        (!line || r.serviceLine === line) &&
        (!f ||
          r.email.includes(f) ||
          (r.owner ?? '').toLowerCase().includes(f) ||
          r.domain.includes(f))
    );
  }, [q.data, find, line]);
  const set = (r: SenderMailbox, body: Partial<SenderMailbox>) => save.mutate({ id: r.id, body });

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-[90vw]">
        <DialogHeader>
          <DialogTitle>📮 Sender mailboxes</DialogTitle>
          <DialogDescription>
            Who sends from which mailbox. A campaign uses its creator&apos;s active mailboxes for
            its business unit and service line (and generic / personalised), 50 SPOCs a day each.
            Passwords are not kept here — the sending credentials stay with n8n.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-2 rounded-md border p-2 text-xs">
          <label className="space-y-1">
            <span className="block font-medium">New mailbox</span>
            <Input
              className="h-8 w-64"
              placeholder="name@domain.com"
              value={add.email}
              onChange={e => setAdd(a => ({ ...a, email: e.target.value }))}
            />
          </label>
          <label className="w-56 space-y-1">
            <span className="block font-medium">Held by</span>
            <UserPicker
              value={add.ownerId || undefined}
              onChange={v => setAdd(a => ({ ...a, ownerId: v ?? '' }))}
              placeholder="Pick a person"
            />
          </label>
          <Sel
            label="Business unit"
            value={add.businessUnit}
            options={BUS}
            onChange={v => setAdd(a => ({ ...a, businessUnit: v ?? 'B2B' }))}
          />
          <Sel
            label="Service line"
            value={add.serviceLine}
            options={LINES}
            onChange={v => setAdd(a => ({ ...a, serviceLine: v ?? 'CSR' }))}
          />
          <Sel
            label="Template type"
            value={add.templateType}
            options={TYPES}
            onChange={v => setAdd(a => ({ ...a, templateType: v ?? 'generic' }))}
          />
          <Button
            size="sm"
            disabled={!add.email.includes('@') || create.isPending}
            onClick={() => create.mutate()}
          >
            Add
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Input
            className="h-8 w-64"
            placeholder="Find mailbox, domain or person…"
            value={find}
            onChange={e => setFind(e.target.value)}
          />
          <Sel
            label="Filter by service line"
            value={line || null}
            options={LINES}
            blank="Every line"
            onChange={v => setLine(v ?? '')}
          />
          <span className="text-muted-foreground">
            {fmtNumber(rows.length)} of {fmtNumber(q.data?.length ?? 0)} mailboxes ·{' '}
            {fmtNumber(rows.filter(r => r.isActive && r.ownerId).length)} active and held
          </span>
        </div>

        <div className="crm-box crm-scroll max-h-[55vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Mailbox</th>
                <th>Domain</th>
                <th>Held by</th>
                <th>BU</th>
                <th>Service line</th>
                <th>Template type</th>
                <th>Health</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {(q.isLoading || q.isError || !rows.length) && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-muted-foreground">
                    {q.isLoading
                      ? 'Loading…'
                      : q.isError
                        ? toApiError(q.error).message
                        : 'No mailboxes match.'}
                  </td>
                </tr>
              )}
              {rows.map(r => (
                <tr key={r.id} className={r.isActive ? undefined : 'opacity-50'}>
                  <td>{r.email}</td>
                  <td>{r.domain}</td>
                  <td className="min-w-48">
                    <UserPicker
                      value={r.ownerId ?? undefined}
                      selectedLabel={r.owner ?? undefined}
                      clearable
                      placeholder="Nobody"
                      onChange={v => set(r, { ownerId: v ?? null })}
                    />
                  </td>
                  <td>
                    <Sel
                      label="Business unit"
                      value={r.businessUnit}
                      options={BUS}
                      onChange={v => set(r, { businessUnit: v })}
                    />
                  </td>
                  <td>
                    <Sel
                      label="Service line"
                      value={r.serviceLine}
                      options={LINES}
                      onChange={v => set(r, { serviceLine: v })}
                    />
                  </td>
                  <td>
                    <Sel
                      label="Template type"
                      value={r.templateType}
                      options={TYPES}
                      blank="personal (default)"
                      onChange={v => set(r, { templateType: v })}
                    />
                  </td>
                  <td>{r.health}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${r.email} active`}
                      checked={r.isActive}
                      onChange={e => set(r, { isActive: e.target.checked })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
