// File: CallPriorityBoard.tsx
// Path: src/features/calls/CallPriorityBoard.tsx
//
// CASPA's 📞 Call Priority pop-up (combined_spoc_dashboard.php cpOverlay): who was mailed on the previous working
// day, with "Status now" and, in the same row, the update to save after the call — call status, SPOC status, a
// comment, the next follow-up. sift adds one line above it: another day, another person, called / not called.
// One component: the /call-priority page and the dashboard's full-screen pop-up both render it.

'use client';

import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/common/badges';
import { CONTROL, Field, PickPill } from '@/components/caspa/kit';
import { PageTitle } from '@/components/common/PageHeader';
import { Combobox } from '@/components/pickers/Combobox';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { CallHistory } from '@/features/calls/CallLog';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import { ClientCell, type OpenHistory } from '@/features/leads/LeadBits';
import { useLookups } from '@/hooks/queries';
import { toApiError } from '@/lib/api/client';
import { callPriorityApi, usersApi } from '@/lib/api/endpoints';
import { celebrate } from '@/lib/celebrate';
import { fmtDateTime, fmtNumber, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  CALL_NEEDS_FOLLOW_UP,
  CALL_STATUS_LABEL,
  callTone,
  type CallPriorityRow,
  type CallStatus,
} from '@/types/callPriority';

const PAGE = 50;
const STATUSES = Object.keys(CALL_STATUS_LABEL) as CallStatus[];
const dayLabel = (d: string, year = false) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    ...(year && { year: 'numeric' }),
  });

/** a call logged on or after the campaign day (an Indian day, wherever the browser is) */
const calledSince = (r: CallPriorityRow, day: string) =>
  !!r.lastCallAt && new Date(r.lastCallAt) >= new Date(`${day}T00:00:00+05:30`);
const isConnected = (s: CallStatus | null) =>
  !!s && (s.startsWith('CONNECTED') || s === 'MEETING_FIXED' || s === 'EMAIL_PROPOSAL_REQUESTED');

const SHOW: [string, string, string, (r: CallPriorityRow, day: string) => boolean][] = [
  ['', 'All', 'Everyone on the list', () => true],
  ['todo', 'Not called', 'No call logged since the campaign day', (r, d) => !calledSince(r, d)],
  ['called', 'Called', 'A call logged on or after the campaign day', calledSince],
  [
    'connected',
    'Connected',
    'Called since the campaign day, and connected',
    (r, d) => calledSince(r, d) && isConnected(r.callStatus),
  ],
  [
    'meeting',
    'Meeting fixed',
    'The call status is Meeting Fixed',
    r => r.callStatus === 'MEETING_FIXED',
  ],
];

function exportCsv(day: string, rows: CallPriorityRow[]) {
  const head = [
    'Client',
    'SPOC',
    'Designation',
    'Mobile',
    'Email',
    'Assigned Sales',
    'SPOC By',
    'Campaign',
    'Stage',
    'Mail status',
    'Sender',
    'Call status',
    'Last call',
    'Calls',
    'SPOC status',
    'Latest comment',
  ];
  const body = rows.map(r => [
    r.client.name,
    r.name,
    r.designation ?? '',
    r.phone ?? '',
    r.email ?? '',
    r.assignedSales.map(a => a.name).join('; '),
    r.owner?.name ?? '',
    r.campaigns.map(c => c.name).join('; '),
    r.stage,
    r.mailStatus,
    r.sender ?? '',
    r.callStatus ? CALL_STATUS_LABEL[r.callStatus] : '',
    r.lastCallAt ? fmtDateTime(r.lastCallAt) : '',
    r.calls,
    r.salesStatus?.label ?? '',
    r.comments[0]?.text ?? '',
  ]);
  const csv = [head, ...body]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv' }));
  a.download = `call-priority-${day}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const CAP = 'block text-[11px] font-bold tracking-wide text-muted-foreground uppercase';
const BOX = cn(CONTROL, 'h-8 text-xs');

/** CASPA .cp-form: "After the call: update" — any one of the fields is enough to save */
function AfterCall({ r }: { r: CallPriorityRow }) {
  const qc = useQueryClient();
  const salesStatuses = useLookups('SALES_STATUS');
  const was = r.salesStatus?.id ?? '';
  const [status, setStatus] = useState<CallStatus | ''>('');
  // null = not touched: follows the SPOC's own status
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sales = picked ?? was;

  const save = async () => {
    const remarks = text.trim();
    if (!status && !remarks && !date && sales === was)
      return setMsg({ ok: false, text: 'Pick a status or type a comment' });
    if (status && CALL_NEEDS_FOLLOW_UP.includes(status) && !date)
      return setMsg({ ok: false, text: 'Give the next follow-up date' });
    if (time && !date) return setMsg({ ok: false, text: 'Give the follow-up date too' });
    setBusy(true);
    setMsg(null);
    try {
      await callPriorityApi.log(r.spocId, {
        source: 'CALL_PRIORITY',
        ...(status && { status }),
        ...(remarks && { remarks }),
        ...(date && { followUpAt: new Date(`${date}T${time || '10:00'}`).toISOString() }),
        ...(sales !== was && { salesStatusId: sales || null }),
      });
      const label = (id: string) =>
        (salesStatuses.data ?? []).find(l => l.id === id)?.label ?? 'no status';
      const from = r.callStatus ? CALL_STATUS_LABEL[r.callStatus] : '-';
      const done = [
        status && `${from} → ${CALL_STATUS_LABEL[status]}`,
        sales !== was && `SPOC status: ${label(was)} → ${label(sales)}`,
        remarks && 'comment saved',
        date && `follow-up ${dayLabel(date)} ${time || '10:00'}`,
      ].filter(Boolean);
      setMsg({ ok: true, text: `✔ ${done.join(' · ')}` });
      if (status) celebrate('call');
      setStatus('');
      setPicked(null);
      setText('');
      setDate('');
      setTime('');
      void qc.invalidateQueries({ queryKey: ['calls', r.spocId] });
      void qc.invalidateQueries({ queryKey: ['call-priority'] });
      void qc.invalidateQueries({ queryKey: ['leads'] });
    } catch (e) {
      setMsg({ ok: false, text: toApiError(e).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-72 space-y-1.5">
      <label className="block">
        <span className={CAP}>Connected Call Status</span>
        <select
          value={status}
          onChange={e => setStatus(e.target.value as CallStatus | '')}
          className={BOX}
        >
          <option value="">- Call status -</option>
          {STATUSES.map(s => (
            <option key={s} value={s}>
              {CALL_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={CAP}>SPOC Status</span>
        <select value={sales} onChange={e => setPicked(e.target.value)} className={BOX}>
          <option value="">--Select Status--</option>
          {/* the SPOC's own status stays selected while the list loads */}
          {r.salesStatus && !salesStatuses.data?.some(l => l.id === was) && (
            <option value={was}>{r.salesStatus.label}</option>
          )}
          {(salesStatuses.data ?? []).map(l => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <div>
        <span className={CAP}>Comments{r.comments.length > 0 && ` (${r.comments.length})`}</span>
        {r.comments.length > 0 && (
          <div className="mb-1 max-h-28 divide-y overflow-y-auto rounded-md border border-l-4 border-l-blue-600 px-2 text-xs">
            {r.comments.map(c => (
              <div key={c.at + c.text} className="py-1 whitespace-pre-wrap">
                {c.text}
                <div className="text-[11px] text-muted-foreground">
                  📅 {fmtDateTime(c.at)}
                  {c.by ? ` · ${c.by}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
        <textarea
          rows={2}
          maxLength={4000}
          value={text}
          onChange={e => setText(e.target.value)}
          aria-label="Comment"
          placeholder="Type your comment here… (date & time are saved with it)"
          className={cn(CONTROL, 'h-auto py-1.5 text-xs')}
        />
      </div>
      <div role="group" aria-label="Next follow-up">
        <span className={CAP}>Next follow-up</span>
        <div className="flex gap-1.5">
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            aria-label="Follow-up date"
            className={BOX}
          />
          <input
            type="time"
            value={time}
            onChange={e => setTime(e.target.value)}
            aria-label="Follow-up time"
            title="Empty = 10:00"
            className={cn(BOX, 'w-28')}
          />
        </div>
      </div>
      <Button
        size="sm"
        className="h-8 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
        disabled={busy}
        onClick={() => void save()}
      >
        💾 {busy ? 'Saving…' : 'Save'}
      </Button>
      {msg && (
        <p
          role="status"
          className={cn(
            'text-xs font-medium',
            msg.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'
          )}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}

export function CallPriorityBoard() {
  const { isSuperAdmin, can } = usePermissions();
  const { user } = useAuth();
  const canPickOwner = isSuperAdmin || can('clients.assign');
  const canUpdate = isSuperAdmin || can('spocs.update');
  // ?owner= and ?f= carry the dashboard's owner and filters, so the list holds what its button counted
  const sp = useSearchParams();
  const [ownerScope] = useState<'me' | 'team' | 'all' | undefined>(() => {
    const o = sp.get('owner');
    return o === 'me' || o === 'team' || o === 'all' ? o : undefined;
  });
  const [filterF] = useState<string | undefined>(() => sp.get('f') || undefined);
  const [day, setDay] = useState('');
  const [owner, setOwner] = useState<string | null>(null);
  const [show, setShow] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [hist, setHist] = useState<Parameters<OpenHistory>[0] | null>(null);

  const users = useQuery({
    queryKey: ['users', 'options', 'call-priority'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    enabled: canPickOwner,
  });
  const params = useMemo(
    () => ({
      ...(day && { day }),
      ...(owner ? { userId: owner } : ownerScope ? { owner: ownerScope } : {}),
      ...(filterF && { f: filterF }),
    }),
    [day, owner, ownerScope, filterF]
  );
  const q = useQuery({
    queryKey: ['call-priority', params],
    queryFn: () => callPriorityApi.list(params),
  });
  const data = q.data;
  const activeDay = data?.day ?? day;

  const found = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (data?.rows ?? []).filter(
      r =>
        !s ||
        [
          r.name,
          r.client.name,
          r.email,
          r.phone,
          r.designation,
          ...r.campaigns.map(c => c.name),
        ].some(v => v?.toLowerCase().includes(s))
    );
  }, [data, search]);
  const test = SHOW.find(x => x[0] === show)![3];
  const rows = found.filter(r => test(r, activeDay));

  const view = JSON.stringify([params, show, search]);
  const [seen, setSeen] = useState(view);
  const [shown, setShown] = useState(PAGE);
  if (seen !== view) {
    setSeen(view);
    setShown(PAGE);
  }

  const mine = !owner && (ownerScope === 'me' || (!ownerScope && !isSuperAdmin));
  const team = owner === 'all' ? !isSuperAdmin : !owner && ownerScope === 'team';
  const skipped = data?.totals.skippedNoMobile ?? 0;
  const cols = canUpdate ? 9 : 8;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div>
        <PageTitle className="w-fit">📞 Call Priority</PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          {data ? fmtNumber(data.rows.length) : '…'} SPOC(s) from the campaigns of{' '}
          <b>{activeDay ? dayLabel(activeDay, true) : 'the previous working day'}</b>
          {mine
            ? ' · assigned to you (Enterprise CSR) or added by you'
            : team
              ? ' · assigned to or added by your team'
              : ''}{' '}
          · client has assigned sales · mobile available - call them today
          {skipped > 0 && ` · ${fmtNumber(skipped)} left out: no 10-digit mobile`}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5 border-b pb-3">
        <Field label="Campaign day" hint="(last 10 working days)" className="w-56">
          <select value={activeDay} onChange={e => setDay(e.target.value)} className={CONTROL}>
            {activeDay && !data?.days.some(d => d.day === activeDay) && (
              <option value={activeDay}>{dayLabel(activeDay)}</option>
            )}
            {(data?.days ?? []).map(d => (
              <option key={d.day} value={d.day}>
                {dayLabel(d.day)} ({fmtNumber(d.spocs)} mailed)
              </option>
            ))}
          </select>
        </Field>
        <Field label="Or any day" className="w-36">
          <input
            type="date"
            value={activeDay}
            onChange={e => setDay(e.target.value)}
            className={CONTROL}
          />
        </Field>
        {canPickOwner && (
          <Field label="Call list of" className="w-52" group>
            <Combobox
              value={owner}
              onChange={setOwner}
              options={[
                ...(isSuperAdmin ? [] : [{ value: 'all', label: 'My whole team' }]),
                ...(users.data ?? []).map(u => ({ value: u.id, label: fullName(u) })),
              ]}
              placeholder={mine ? 'Me' : ownerScope === 'team' ? 'My team' : 'Everyone'}
              clearable
            />
          </Field>
        )}
        <Field label="Search" className="w-60">
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Client, SPOC, mobile, campaign…"
            className={CONTROL}
          />
        </Field>
        <Button
          className="h-9 text-xs"
          variant="ghost"
          title="Back to the previous working day, every filter cleared"
          onClick={() => {
            setDay('');
            setOwner(null);
            setShow('');
            setSearch('');
          }}
        >
          <RotateCcw /> Reset
        </Button>
        <Button
          className="ml-auto h-9 text-xs"
          variant="outline"
          disabled={!rows.length}
          onClick={() => exportCsv(activeDay, rows)}
        >
          <Download /> Export
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
        {SHOW.map(([key, label, title, t]) => (
          <PickPill
            key={key || 'all'}
            on={show === key}
            title={title}
            onClick={() => setShow(key)}
            count={{
              n: data && found.filter(r => t(r, activeDay)).length,
              failed: q.isError,
            }}
          >
            {label}
          </PickPill>
        ))}
      </div>

      <div className="crm-box crm-scroll min-h-0 flex-1">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col">#</th>
              <th scope="col">Client</th>
              <th scope="col">SPOC</th>
              <th scope="col">Designation</th>
              <th scope="col">Mobile</th>
              <th scope="col">Email</th>
              <th scope="col">Campaign</th>
              <th scope="col">Status now</th>
              {canUpdate && <th scope="col">After the call: update</th>}
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <tr>
                <td colSpan={cols} className="py-8 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading…'
                    : q.isError
                      ? `Could not load: ${q.error.message}`
                      : data?.rows.length
                        ? 'Nobody matches this filter.'
                        : "Nothing to call from that day's campaigns."}
                </td>
              </tr>
            )}
            {rows.slice(0, shown).map((r, i) => {
              const digits = (r.phone ?? '').replace(/\D/g, '').slice(-10);
              return (
                <Fragment key={r.spocId}>
                  <tr className="align-top">
                    <td className="text-muted-foreground tabular">{i + 1}</td>
                    <td>
                      <ClientCell c={r.client} onOpen={setHist} />
                      <div
                        className="max-w-60 truncate text-[11px] text-muted-foreground"
                        title={r.assignedSales.map(a => a.name).join('\n')}
                      >
                        Sales: {r.assignedSales.map(a => a.name).join(', ')}
                      </div>
                    </td>
                    <td>
                      {r.canOpen ? (
                        <button
                          type="button"
                          title="Everything that happened with this SPOC"
                          className="text-left font-semibold text-blue-700 hover:underline dark:text-blue-400"
                          onClick={() => setHist({ kind: 'spoc', id: r.spocId, name: r.name })}
                        >
                          {r.name}
                        </button>
                      ) : (
                        <span
                          className="font-semibold"
                          title="On your list as the client's Assigned Sales. You can call and save the update here; the full record opens for its SPOC By."
                        >
                          {r.name}
                        </span>
                      )}
                      {r.owner && r.owner.id !== user?.id && (
                        <div className="text-[11px] text-muted-foreground">
                          SPOC By {r.owner.name}
                        </div>
                      )}
                    </td>
                    <td className="max-w-48">{r.designation ?? '-'}</td>
                    <td className="whitespace-nowrap">
                      <a href={`tel:+91${digits}`} title="Call" className="hover:underline">
                        📞 {r.phone}
                      </a>{' '}
                      <a
                        href={`https://wa.me/91${digits}`}
                        target="_blank"
                        rel="noopener"
                        title="WhatsApp"
                        aria-label={`WhatsApp ${r.name}`}
                      >
                        💬
                      </a>
                    </td>
                    <td>
                      {r.email ? (
                        <a href={`mailto:${r.email}`} className="hover:underline">
                          {r.email}
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="max-w-60">
                      {r.campaigns.map(c => (
                        <div key={c.id}>
                          <CampaignLink id={c.id} name={c.name} />
                        </div>
                      ))}
                      <div className="text-[11px] text-muted-foreground">
                        {r.stage === 'FRESH' ? 'First mail' : r.stage} ·{' '}
                        {r.mailStatus.toLowerCase()}
                        {r.sender ? ` · ${r.sender}` : ''}
                      </div>
                    </td>
                    <td className="space-y-1">
                      <div>
                        <b>Call:</b>{' '}
                        {r.callStatus ? (
                          <Pill tone={callTone(r.callStatus)}>
                            {CALL_STATUS_LABEL[r.callStatus]}
                          </Pill>
                        ) : (
                          '-'
                        )}
                        {r.callStatusAt && (
                          <div className="text-[11px] text-muted-foreground">
                            {fmtDateTime(r.callStatusAt)}
                          </div>
                        )}
                      </div>
                      <div>
                        <b>SPOC:</b> {r.salesStatus?.label ?? '-'}
                      </div>
                      {r.calls > 0 && (
                        <button
                          type="button"
                          aria-expanded={open === r.spocId}
                          className="text-blue-700 hover:underline dark:text-blue-400"
                          onClick={() => setOpen(open === r.spocId ? null : r.spocId)}
                        >
                          {fmtNumber(r.calls)} call{r.calls === 1 ? '' : 's'} logged
                        </button>
                      )}
                    </td>
                    {canUpdate && (
                      <td>
                        <AfterCall r={r} />
                      </td>
                    )}
                  </tr>
                  {open === r.spocId && (
                    <tr className="bg-muted/30">
                      <td />
                      <td colSpan={cols - 1} className="py-3">
                        <CallHistory spocId={r.spocId} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {rows.length > shown && (
          <div className="p-3 text-center">
            <Button size="sm" variant="outline" onClick={() => setShown(shown + PAGE)}>
              Load more ({fmtNumber(rows.length - shown)} left)
            </Button>
          </div>
        )}
      </div>

      {hist?.kind === 'client' && (
        <ClientHistoryDialog clientId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
      {hist?.kind === 'spoc' && (
        <SpocJourneyDialog spocId={hist.id} name={hist.name} onClose={() => setHist(null)} />
      )}
    </div>
  );
}
