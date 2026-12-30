// File: CallLog.tsx
// Path: src/features/calls/CallLog.tsx
//
// CASPA call_priority_save, as a reusable piece: after a call, pick one of the 15 call statuses,
// optionally change the SPOC's sales status, add remarks, and (for "call again" statuses) a
// follow-up date/time — which becomes a CALL task. Plus the call history table (s_call_history).

'use client';

import { celebrate } from '@/lib/celebrate';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Pill } from '@/components/common/badges';
import { Combobox } from '@/components/pickers/Combobox';
import { useAction } from '@/hooks/useResource';
import { useLookups } from '@/hooks/queries';
import { callPriorityApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import {
  CALL_NEEDS_FOLLOW_UP,
  CALL_STATUS_LABEL,
  callTone,
  type CallStatus,
} from '@/types/callPriority';

const STATUS_OPTIONS = (Object.keys(CALL_STATUS_LABEL) as CallStatus[]).map(v => ({
  value: v,
  label: CALL_STATUS_LABEL[v],
}));

export function LogCallForm({
  spocId,
  salesStatusId,
  source = 'MANUAL',
  onSaved,
}: {
  spocId: string;
  salesStatusId?: string | null;
  source?: 'MANUAL' | 'CALL_PRIORITY';
  onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const salesStatuses = useLookups('SALES_STATUS');
  const [status, setStatus] = useState<CallStatus | null>(null);
  const [sales, setSales] = useState<string | null>(salesStatusId ?? null);
  const [remarks, setRemarks] = useState('');
  const [followUp, setFollowUp] = useState('');
  const needsFollowUp = !!status && CALL_NEEDS_FOLLOW_UP.includes(status);

  const save = useAction(
    () =>
      callPriorityApi.log(spocId, {
        status: status!,
        source,
        ...(remarks.trim() && { remarks: remarks.trim() }),
        ...(followUp && { followUpAt: new Date(followUp).toISOString() }),
        ...(sales !== (salesStatusId ?? null) && { salesStatusId: sales }),
      }),
    {
      success: 'Call logged',
      onSuccess: () => {
        celebrate('call');
        setStatus(null);
        setRemarks('');
        setFollowUp('');
        void qc.invalidateQueries({ queryKey: ['calls', spocId] });
        void qc.invalidateQueries({ queryKey: ['call-priority'] });
        onSaved?.();
      },
    }
  );

  return (
    <div className="grid gap-2 sm:grid-cols-[14rem_12rem_1fr_13rem_auto] sm:items-start">
      <Combobox
        value={status}
        onChange={v => setStatus(v as CallStatus | null)}
        options={STATUS_OPTIONS}
        placeholder="Call status *"
      />
      <Combobox
        value={sales}
        onChange={setSales}
        options={(salesStatuses.data ?? []).map(l => ({ value: l.id, label: l.label }))}
        placeholder="SPOC sales status"
        clearable
      />
      <Textarea
        value={remarks}
        onChange={e => setRemarks(e.target.value)}
        placeholder="Remarks"
        rows={1}
        className="min-h-9"
      />
      <div className="space-y-0.5">
        <Input
          type="datetime-local"
          value={followUp}
          onChange={e => setFollowUp(e.target.value)}
          aria-label="Follow-up date and time"
          className={needsFollowUp && !followUp ? 'border-amber-500' : ''}
        />
        <p className="text-[11px] text-muted-foreground">
          {needsFollowUp
            ? 'Follow-up required for this status'
            : 'Follow-up (optional) → a call task'}
        </p>
      </div>
      <Button
        size="sm"
        onClick={() => save.mutate()}
        disabled={!status || (needsFollowUp && !followUp) || save.isPending}
      >
        <PhoneCall /> Save
      </Button>
    </div>
  );
}

export function CallHistory({ spocId, limit }: { spocId: string; limit?: number }) {
  const q = useQuery({
    queryKey: ['calls', spocId],
    queryFn: () => callPriorityApi.history(spocId),
  });
  const rows = limit ? (q.data ?? []).slice(0, limit) : (q.data ?? []);
  if (q.isLoading) return <p className="text-xs text-muted-foreground">Loading call history…</p>;
  if (!rows.length) return <p className="text-xs text-muted-foreground">No calls logged yet.</p>;
  return (
    <div className="crm-box crm-scroll max-h-72">
      <table className="crm-sheet">
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col">When</th>
            <th scope="col">Status</th>
            <th scope="col">Was</th>
            <th scope="col">Remarks</th>
            <th scope="col">Follow-up</th>
            <th scope="col">By</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fmtDateTime(r.occurredAt)}</td>
              <td>
                <Pill tone={callTone(r.status)}>{CALL_STATUS_LABEL[r.status]}</Pill>
              </td>
              <td className="text-muted-foreground">
                {r.prevStatus ? CALL_STATUS_LABEL[r.prevStatus] : '—'}
              </td>
              <td className="max-w-md whitespace-pre-wrap">{r.remarks ?? '—'}</td>
              <td className="whitespace-nowrap">
                {r.followUpAt ? fmtDateTime(r.followUpAt) : '—'}
              </td>
              <td className="whitespace-nowrap">{r.calledBy?.name ?? '—'}</td>
              <td className="text-muted-foreground">
                {r.source === 'IMPORT'
                  ? 'CASPA'
                  : r.source === 'CALL_PRIORITY'
                    ? 'Call priority'
                    : 'Manual'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
