// File: page.tsx
// Path: src/app/(app)/call-priority/page.tsx
//
// 📞 Call Priority — CASPA's call list (combined_spoc_dashboard.php ?api=call_priority):
// the SPOCs a campaign mailed on the PREVIOUS WORKING DAY (Monday looks at Friday), whose owner is
// me, whose client has an Assigned Sales, and who have a 10-digit mobile. Each row is updated right
// here after the call (CASPA call_priority_save): call status, SPOC sales status, remarks, follow-up.
// Super admin sees everyone's list and can narrow it to one owner.

'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Download, Phone, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { CallHistory, LogCallForm } from '@/features/calls/CallLog';
import { callPriorityApi, usersApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import { CALL_STATUS_LABEL, callTone, type CallPriorityRow } from '@/types/callPriority';

type Show = 'all' | 'todo' | 'called' | 'connected';

const dayLabel = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });

function exportCsv(day: string, rows: CallPriorityRow[]) {
  const head = ['Client', 'SPOC', 'Designation', 'Mobile', 'Email', 'Assigned Sales', 'Owner', 'Campaign', 'Stage', 'Mail status', 'Sender', 'Call status', 'Last call', 'Calls', 'Sales status', 'Last remarks'];
  const body = rows.map(r => [
    r.client.name, r.name, r.designation ?? '', r.phone ?? '', r.email ?? '',
    r.assignedSales.map(a => a.name).join('; '), r.owner?.name ?? '', r.campaigns.map(c => c.name).join('; '),
    r.stage, r.mailStatus, r.sender ?? '', r.callStatus ? CALL_STATUS_LABEL[r.callStatus] : '',
    r.lastCallAt ? fmtDateTime(r.lastCallAt) : '', String(r.calls), r.salesStatus?.label ?? '', r.lastRemarks ?? '',
  ]);
  const csv = [head, ...body].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
  a.download = `call-priority-${day}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function Stat({ label, value, hint, tone }: { label: string; value: number | string; hint?: string; tone?: string }) {
  return (
    <div className="crm-box flex flex-col items-center justify-center gap-0.5 p-3 text-center" title={hint}>
      <span className={cn('text-xl font-semibold tabular-nums', tone)}>{value}</span>
      <span className="text-[11px] text-muted-foreground uppercase tracking-wide">{label}</span>
    </div>
  );
}

function CallPriorityPage() {
  const { isSuperAdmin, can } = usePermissions();
  const canPickOwner = isSuperAdmin || can('clients.assign');
  const [day, setDay] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ['users', 'options', 'call-priority'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canPickOwner,
  });

  const params = useMemo(
    () => ({ ...(day && { day }), ...(owner && { userId: owner }) }),
    [day, owner]
  );
  const q = useQuery({ queryKey: ['call-priority', params], queryFn: () => callPriorityApi.list(params) });
  const data = q.data;
  const activeDay = data?.day ?? day ?? '';

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (data?.rows ?? []).filter(r => {
      const calledOnOrAfter = !!r.lastCallAt && r.lastCallAt.slice(0, 10) >= activeDay;
      if (show === 'todo' && calledOnOrAfter) return false;
      if (show === 'called' && !calledOnOrAfter) return false;
      if (show === 'connected' && !(r.callStatus && (r.callStatus.startsWith('CONNECTED') || r.callStatus === 'MEETING_FIXED' || r.callStatus === 'EMAIL_PROPOSAL_REQUESTED'))) return false;
      if (!s) return true;
      return [r.name, r.client.name, r.email, r.phone, r.designation, ...r.campaigns.map(c => c.name)]
        .some(v => v?.toLowerCase().includes(s));
    });
  }, [data, show, search, activeDay]);

  const t = data?.totals;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="SPOCs a campaign mailed on the previous working day: owned by you, client has an Assigned Sales, 10-digit mobile.">
            Call priority
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {data ? (
              <>
                Campaign day <b>{dayLabel(data.day)}</b>
                {data.day === data.defaultDay ? ' (previous working day)' : ''} · call them, then update the row.
              </>
            ) : (
              '…'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canPickOwner && (
            <Combobox
              value={owner}
              onChange={setOwner}
              options={[
                ...(isSuperAdmin ? [] : [{ value: 'all', label: 'My whole team' }]),
                ...(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) })),
              ]}
              placeholder={isSuperAdmin ? 'Everyone' : 'Me'}
              clearable
              className="w-52"
            />
          )}
          <Input
            type="date"
            value={activeDay}
            onChange={e => setDay(e.target.value || null)}
            className="w-40"
            aria-label="Campaign day"
          />
          <Button size="sm" variant="ghost" onClick={() => { setDay(null); setOwner(null); setShow('all'); setSearch(''); }}>
            <RotateCcw /> Reset
          </Button>
        </div>
      </div>

      {/* the last 10 working days, with how many SPOCs each one put on the list */}
      <div className="crm-box crm-scroll">
        <table className="crm-sheet">
          <thead>
            <tr>
              <th scope="col" className="whitespace-nowrap">Campaign day</th>
              {(data?.days ?? []).map(d => (
                <th key={d.day} scope="col" className="text-center whitespace-nowrap">
                  {dayLabel(d.day)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="text-muted-foreground">SPOCs mailed</td>
              {(data?.days ?? []).map(d => (
                <td key={d.day} className="text-center">
                  <button
                    type="button"
                    onClick={() => setDay(d.day)}
                    className={cn(
                      'rounded px-2 py-0.5 tabular-nums hover:bg-muted',
                      d.day === activeDay && 'bg-primary font-semibold text-primary-foreground hover:bg-primary'
                    )}
                  >
                    {fmtNumber(d.spocs)}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="To call" value={fmtNumber(t?.spocs ?? 0)} />
        <Stat label="Called" value={fmtNumber(t?.called ?? 0)} tone="text-sky-600" hint="a call logged on or after the campaign day" />
        <Stat label="Connected" value={fmtNumber(t?.connected ?? 0)} tone="text-emerald-600" />
        <Stat label="Meeting fixed" value={fmtNumber(t?.meetings ?? 0)} tone="text-violet-600" />
        <Stat label="No 10-digit mobile" value={fmtNumber(t?.skippedNoMobile ?? 0)} tone="text-muted-foreground" hint="mailed, but left off the list (CASPA rule)" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={show}
            onChange={setShow}
            options={[
              { value: 'all', label: 'All' },
              { value: 'todo', label: 'Not called' },
              { value: 'called', label: 'Called' },
              { value: 'connected', label: 'Connected' },
            ]}
          />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search SPOC, client, campaign…" className="w-64" />
          <span className="text-[13px] text-muted-foreground">{fmtNumber(rows.length)} rows</span>
        </div>
        <Button size="xs" variant="outline" disabled={!rows.length} onClick={() => exportCsv(activeDay, rows)}>
          <Download /> Export
        </Button>
      </div>

      <div className="crm-box crm-scroll min-h-0 flex-1">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col" className="w-8" />
              <th scope="col">#</th>
              <th scope="col">Client</th>
              <th scope="col">SPOC</th>
              <th scope="col">Designation</th>
              <th scope="col">Mobile</th>
              <th scope="col">Email</th>
              <th scope="col">Assigned sales</th>
              {isSuperAdmin && <th scope="col">SPOC by</th>}
              <th scope="col">Campaign</th>
              <th scope="col">Mail</th>
              <th scope="col">Call status</th>
              <th scope="col" className="text-right">Calls</th>
              <th scope="col">Sales status</th>
              <th scope="col">Last remarks</th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr><td colSpan={15} className="py-6 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {!q.isLoading && !rows.length && (
              <tr>
                <td colSpan={15} className="py-6 text-center text-muted-foreground">
                  Nobody to call for {activeDay ? dayLabel(activeDay) : 'this day'}. Pick another campaign day above.
                </td>
              </tr>
            )}
            {rows.map((r, i) => {
              const isOpen = open === r.spocId;
              return (
                <Fragment key={r.spocId}>
                  <tr className={cn(isOpen && 'bg-muted/50')}>
                    <td>
                      <button type="button" onClick={() => setOpen(isOpen ? null : r.spocId)} aria-label="Update after the call" className="text-muted-foreground hover:text-foreground">
                        {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                      </button>
                    </td>
                    <td className="tabular-nums text-muted-foreground">{i + 1}</td>
                    <td className="max-w-56 truncate" title={r.client.name}>
                      <Link href={`/clients/${r.client.id}`} className="hover:underline">{r.client.name}</Link>
                    </td>
                    <td className="whitespace-nowrap">
                      <Link href={`/spocs/${r.spocId}`} className="font-medium hover:underline">{r.name}</Link>
                    </td>
                    <td className="max-w-48 truncate" title={r.designation ?? ''}>{r.designation ?? '—'}</td>
                    <td className="whitespace-nowrap">
                      {r.phone ? (
                        <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 hover:underline">
                          <Phone className="size-3" /> {r.phone}
                        </a>
                      ) : '—'}
                    </td>
                    <td className="max-w-52 truncate" title={r.email ?? ''}>{r.email ?? '—'}</td>
                    <td className="whitespace-nowrap">{r.assignedSales.map(a => a.name).join(', ') || '—'}</td>
                    {isSuperAdmin && <td className="whitespace-nowrap">{r.owner?.name ?? '—'}</td>}
                    <td className="max-w-56 truncate" title={r.campaigns.map(c => c.name).join('\n')}>
                      {r.campaigns[0] && <Link href={`/campaigns/${r.campaigns[0].id}`} className="hover:underline">{r.campaigns[0].name}</Link>}
                      {r.campaigns.length > 1 && <span className="text-muted-foreground"> +{r.campaigns.length - 1}</span>}
                      <div className="text-[11px] text-muted-foreground">{r.stage === 'FRESH' ? 'First mail' : r.stage}{r.sender ? ` · ${r.sender}` : ''}</div>
                    </td>
                    <td><Pill tone={['CLICKED', 'OPENED', 'REPLIED'].includes(r.mailStatus) ? 'success' : ['BOUNCED', 'FAILED'].includes(r.mailStatus) ? 'danger' : 'neutral'}>{r.mailStatus.toLowerCase()}</Pill></td>
                    <td className="whitespace-nowrap">
                      {r.callStatus ? (
                        <>
                          <Pill tone={callTone(r.callStatus)}>{CALL_STATUS_LABEL[r.callStatus]}</Pill>
                          <div className="text-[11px] text-muted-foreground">{fmtDateTime(r.callStatusAt)}</div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Not called</span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">{r.calls}</td>
                    <td className="whitespace-nowrap">{r.salesStatus?.label ?? '—'}</td>
                    <td className="max-w-64 truncate" title={r.lastRemarks ?? ''}>{r.lastRemarks ?? '—'}</td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-muted/30">
                      <td />
                      <td colSpan={14} className="space-y-3 py-3">
                        <LogCallForm
                          spocId={r.spocId}
                          salesStatusId={r.salesStatus?.id ?? null}
                          source="CALL_PRIORITY"
                        />
                        <CallHistory spocId={r.spocId} limit={10} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="spocs.read">
      <CallPriorityPage />
    </RequirePermission>
  );
}
