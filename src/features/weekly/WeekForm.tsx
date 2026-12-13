// File: WeekForm.tsx
// Path: src/features/weekly/WeekForm.tsx
//
// One business unit's weekly review — this week's actuals and next week's plan, the eight
// metrics CASPA's meeting_review_form.php collects. A past week is read-only.

'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { tourTarget } from '@/features/tour/tour.constants';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { useAction } from '@/hooks/useResource';
import { weeklyReviewApi } from '@/lib/api/endpoints';
import type { WeeklyReview, WeeklyReviewInput } from '@/types/weeklyReview';

const METRICS: { key: string; label: string; money?: boolean }[] = [
  { key: 'virtualMeetings', label: 'Virtual meetings' },
  { key: 'inpersonMeetings', label: 'In-person meetings' },
  { key: 'emailsPlanned', label: 'Emails planned' },
  { key: 'dataGrabbing', label: 'Data grabbing' },
  { key: 'proposalSubmittedNo', label: 'Proposals submitted (no.)' },
  { key: 'proposalSubmittedRs', label: 'Proposals submitted (₹)', money: true },
  { key: 'proposalClosedNo', label: 'Proposals closed (no.)' },
  { key: 'proposalClosedRs', label: 'Proposals closed (₹)', money: true },
];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** map a "this week" metric key to its "next week" column name on the server */
const NEXT: Record<string, string> = {
  virtualMeetings: 'nextVirtualMeetings',
  inpersonMeetings: 'nextInpersonMeetings',
  emailsPlanned: 'nextEmailsPlanned',
  dataGrabbing: 'nextDataGrabbing',
  proposalSubmittedNo: 'nextProposalSubmitNo',
  proposalSubmittedRs: 'nextProposalSubmitRs',
  proposalClosedNo: 'nextProposalCloseNo',
  proposalClosedRs: 'nextProposalCloseRs',
};

type Form = Record<string, string>;

const blank = (): Form => {
  const f: Form = { remarks: '' };
  for (const m of METRICS) {
    f[m.key] = '';
    f[`next${cap(m.key)}`] = '';
  }
  return f;
};

function fromReview(r: WeeklyReview): Form {
  const f = blank();
  const rec = r as unknown as Record<string, unknown>;
  for (const m of METRICS) {
    f[m.key] = String(rec[m.key] ?? '');
    f[`next${cap(m.key)}`] = String(rec[NEXT[m.key]] ?? '');
  }
  f.remarks = r.remarks ?? '';
  return f;
}

export function WeekForm({
  businessUnitId,
  businessUnitName,
  year,
  week,
  readOnly,
  existing,
  onSaved,
}: {
  businessUnitId: string;
  businessUnitName: string;
  year: number;
  week: number;
  readOnly: boolean;
  existing?: WeeklyReview;
  onSaved: () => void;
}) {
  const [f, setF] = useState<Form>(() => (existing ? fromReview(existing) : blank()));
  useEffect(() => {
    setF(existing ? fromReview(existing) : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id, businessUnitId, week, year]);

  const save = useAction((body: WeeklyReviewInput) => weeklyReviewApi.save(body), {
    success: 'Saved',
    onSuccess: onSaved,
  });

  const n = (k: string) => Number(String(f[k]).replace(/[^\d.]/g, '')) || 0;
  const submit = (status: 'DRAFT' | 'SUBMITTED') => {
    const body = {
      businessUnitId,
      year,
      week,
      status,
      remarks: f.remarks.trim() || null,
    } as WeeklyReviewInput;
    for (const m of METRICS) {
      (body as unknown as Record<string, number>)[m.key] = n(m.key);
      (body as unknown as Record<string, number>)[NEXT[m.key]] = n(`next${cap(m.key)}`);
    }
    save.mutate(body);
  };

  const cell = (k: string, money?: boolean) => (
    <Input
      inputMode={money ? 'decimal' : 'numeric'}
      value={f[k]}
      disabled={readOnly}
      onChange={e => setF(p => ({ ...p, [k]: e.target.value }))}
      className="h-9 text-right tabular"
      aria-label={k}
    />
  );

  return (
    <div className="crm-box p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">{businessUnitName}</h3>
        {existing?.status === 'SUBMITTED' && (
          <span className="text-xs font-medium text-success">Submitted</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1.5 text-left font-medium">Metric</th>
              <th className="py-1.5 text-right font-medium">This week</th>
              <th className="py-1.5 text-right font-medium">Next week (plan)</th>
            </tr>
          </thead>
          <tbody>
            {METRICS.map(m => (
              <tr key={m.key} className="border-b border-dotted">
                <td className="py-1.5 pr-2">{m.label}</td>
                <td className="w-32 py-1 pl-2">{cell(m.key, m.money)}</td>
                <td className="w-32 py-1 pl-2">{cell(`next${cap(m.key)}`, m.money)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Field label="Remarks" htmlFor={`rem-${businessUnitId}`} className="mt-3">
        <Textarea
          id={`rem-${businessUnitId}`}
          rows={2}
          value={f.remarks}
          disabled={readOnly}
          onChange={e => setF(p => ({ ...p, remarks: e.target.value }))}
          placeholder="Accounts stuck, help needed, anything worth saying…"
        />
      </Field>

      {!readOnly && (
        <div className="mt-3 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={save.isPending}
            onClick={() => submit('DRAFT')}
          >
            Save draft
          </Button>
          <Button
            size="sm"
            disabled={save.isPending}
            onClick={() => submit('SUBMITTED')}
            {...tourTarget('weekly-save')}
          >
            {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
            Submit
          </Button>
        </div>
      )}
    </div>
  );
}
