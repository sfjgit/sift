// File: DeliveryForm.tsx
// Path: src/features/delivery/DeliveryForm.tsx
//
// The entry side of CASPA delivery_tracking_report.php ("Back to Form"). Pick a person + period,
// enter planned vs achieved for each pipeline stage, mark whether the CRM was updated, save. The
// variance is shown live as you type. One row per person per ISO week — saving again overwrites.

'use client';

import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/forms/fields';
import { Combobox } from '@/components/pickers/Combobox';
import { cn } from '@/lib/utils';
import { useAction } from '@/hooks/useResource';
import { deliveryTrackingApi } from '@/lib/api/endpoints';
import { fullName } from '@/lib/format';
import type { UserOption } from '@/types/org';
import {
  DELIVERY_STAGES,
  type DeliveryInput,
  type DeliveryRecord,
  type StageCounts,
} from '@/types/deliveryTracking';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** current ISO week + month + year, matching the backend's week numbering */
function nowPeriod(): { year: number; month: number; week: number } {
  const d = new Date();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - start.getTime()) / 86400000 + 1) / 7);
  return { year: t.getUTCFullYear(), month: d.getMonth() + 1, week };
}

type Counts = Record<string, string>;
const countsFromRecord = (r?: DeliveryRecord | null): Counts => {
  const c: Counts = {};
  for (const s of DELIVERY_STAGES) {
    c[`${s.key}Planned`] = r ? String(r[`${s.key}Planned` as keyof StageCounts] ?? '') : '';
    c[`${s.key}Achieved`] = r ? String(r[`${s.key}Achieved` as keyof StageCounts] ?? '') : '';
  }
  return c;
};

export function DeliveryForm({
  record,
  users,
  canPickUser,
  onSaved,
}: {
  /** when set, the form edits this row (period + subject locked to it) */
  record?: DeliveryRecord | null;
  users: UserOption[];
  canPickUser: boolean;
  onSaved: (r: DeliveryRecord) => void;
}) {
  const start = nowPeriod();
  const [userId, setUserId] = useState<string | null>(record?.userId ?? null);
  const [year, setYear] = useState(record?.year ?? start.year);
  const [month, setMonth] = useState(record?.month ?? start.month);
  const [week, setWeek] = useState(record?.week ?? start.week);
  const [c, setC] = useState<Counts>(() => countsFromRecord(record));
  const [crmUpdated, setCrmUpdated] = useState(record?.crmUpdated ?? false);
  const [remarks, setRemarks] = useState(record?.remarks ?? '');
  const editing = !!record;

  const save = useAction((body: DeliveryInput) => deliveryTrackingApi.save(body), {
    success: 'Saved',
    onSuccess: onSaved,
  });

  const n = (k: string) => Number(String(c[k] ?? '').replace(/[^\d.-]/g, '')) || 0;
  const submit = () => {
    const body: DeliveryInput = { year, month, week, crmUpdated, remarks: remarks.trim() || null };
    if (userId) body.userId = userId;
    const bag = body as unknown as Record<string, number>;
    for (const s of DELIVERY_STAGES) {
      bag[`${s.key}Planned`] = n(`${s.key}Planned`);
      bag[`${s.key}Achieved`] = n(`${s.key}Achieved`);
    }
    save.mutate(body);
  };

  const years = [start.year - 2, start.year - 1, start.year, start.year + 1];

  return (
    <div className="crm-box space-y-4 p-4">
      {/* period + subject */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {canPickUser && (
          <Field label="Person">
            <Combobox
              value={userId}
              onChange={setUserId}
              options={users.map(u => ({ value: u.id, label: fullName(u) }))}
              placeholder="Me"
              clearable
              disabled={editing}
            />
          </Field>
        )}
        <Field label="Year">
          <Combobox
            value={String(year)}
            onChange={v => setYear(Number(v) || start.year)}
            options={years.map(y => ({ value: String(y), label: String(y) }))}
            disabled={editing}
          />
        </Field>
        <Field label="Month">
          <Combobox
            value={String(month)}
            onChange={v => setMonth(Number(v) || start.month)}
            options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
            disabled={editing}
          />
        </Field>
        <Field label="Week (ISO)">
          <Combobox
            value={String(week)}
            onChange={v => setWeek(Number(v) || start.week)}
            options={Array.from({ length: 53 }, (_, i) => ({
              value: String(i + 1),
              label: `W${i + 1}`,
            }))}
            disabled={editing}
          />
        </Field>
      </div>

      {/* stage grid */}
      <div className="overflow-x-auto">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1.5 text-left font-medium">Stage</th>
              <th className="py-1.5 text-right font-medium">Planned</th>
              <th className="py-1.5 text-right font-medium">Achieved</th>
              <th className="py-1.5 text-right font-medium">Variance</th>
            </tr>
          </thead>
          <tbody>
            {DELIVERY_STAGES.map(s => {
              const v = n(`${s.key}Achieved`) - n(`${s.key}Planned`);
              return (
                <tr key={s.key} className="border-b border-dotted">
                  <td className="py-1.5 pr-2 font-medium">{s.label}</td>
                  <td className="w-28 py-1 pl-2">
                    <Input
                      inputMode="numeric"
                      value={c[`${s.key}Planned`] ?? ''}
                      onChange={e => setC(p => ({ ...p, [`${s.key}Planned`]: e.target.value }))}
                      className="h-9 text-right tabular"
                      aria-label={`${s.label} planned`}
                    />
                  </td>
                  <td className="w-28 py-1 pl-2">
                    <Input
                      inputMode="numeric"
                      value={c[`${s.key}Achieved`] ?? ''}
                      onChange={e => setC(p => ({ ...p, [`${s.key}Achieved`]: e.target.value }))}
                      className="h-9 text-right tabular"
                      aria-label={`${s.label} achieved`}
                    />
                  </td>
                  <td
                    className={cn(
                      'w-20 py-1.5 pr-1 text-right tabular font-medium',
                      v > 0 ? 'text-success' : v < 0 ? 'text-destructive' : 'text-muted-foreground'
                    )}
                  >
                    {v > 0 ? `+${v}` : v}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <label className="flex items-center gap-2 text-[13.5px]">
        <Checkbox checked={crmUpdated} onCheckedChange={v => setCrmUpdated(v === true)} />
        CRM updated
      </label>

      <Field label="Remarks">
        <Textarea
          rows={2}
          value={remarks}
          onChange={e => setRemarks(e.target.value)}
          placeholder="Anything worth noting for this week…"
        />
      </Field>

      <div className="flex justify-end">
        <Button size="sm" disabled={save.isPending} onClick={submit}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
          {editing ? 'Update entry' : 'Save entry'}
        </Button>
      </div>
    </div>
  );
}
