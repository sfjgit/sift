// File: WeekForm.tsx
// Path: src/features/weekly/WeekForm.tsx
//
// One business unit's weekly review — this week's actuals and next week's plan, the eight
// metrics CASPA's meeting_review_form.php collects. A past week is read-only.

'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { tourTarget } from '@/features/tour/tour.constants';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { cn } from '@/lib/utils';
import { useAction } from '@/hooks/useResource';
import { weeklyReviewApi } from '@/lib/api/endpoints';
import type { NamedRef } from '@/types/api';
import type {
  ServiceLineData,
  ServiceLineSplitRow,
  WeeklyReview,
  WeeklyReviewInput,
} from '@/types/weeklyReview';

const METRICS: { key: string; label: string; short: string; money?: boolean }[] = [
  { key: 'virtualMeetings', label: 'Virtual meetings', short: 'Virtual' },
  { key: 'inpersonMeetings', label: 'In-person meetings', short: 'In-person' },
  { key: 'emailsPlanned', label: 'Emails planned', short: 'Emails' },
  { key: 'dataGrabbing', label: 'Data grabbing', short: 'Data' },
  { key: 'proposalSubmittedNo', label: 'Proposals submitted (no.)', short: 'Prop. no.' },
  { key: 'proposalSubmittedRs', label: 'Proposals submitted (₹)', short: 'Prop. ₹', money: true },
  { key: 'proposalClosedNo', label: 'Proposals closed (no.)', short: 'Closed no.' },
  { key: 'proposalClosedRs', label: 'Proposals closed (₹)', short: 'Closed ₹', money: true },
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

/** the per-service-line split, as editable strings: { [serviceLineId]: { [metric]: "value" } } */
type Split = Record<string, Record<string, string>>;

function splitFromReview(r?: WeeklyReview): Split {
  const data = r?.serviceLineData;
  if (!data) return {};
  const out: Split = {};
  for (const [slId, row] of Object.entries(data)) {
    const rec = row as Record<string, unknown>;
    out[slId] = {};
    for (const m of METRICS) out[slId][m.key] = String(rec[m.key] ?? '');
  }
  return out;
}

/** collapse the split strings to numbers, dropping service lines left entirely blank */
function buildSplit(split: Split): ServiceLineData | null {
  const out: ServiceLineData = {};
  for (const [slId, row] of Object.entries(split)) {
    const r: ServiceLineSplitRow = {};
    let any = false;
    for (const m of METRICS) {
      const v = Number(String(row[m.key] ?? '').replace(/[^\d.]/g, '')) || 0;
      if (v) {
        (r as Record<string, number>)[m.key] = v;
        any = true;
      }
    }
    if (any) out[slId] = r;
  }
  return Object.keys(out).length ? out : null;
}

export function WeekForm({
  businessUnitId,
  businessUnitName,
  serviceLineId = null,
  year,
  month,
  week,
  readOnly,
  existing,
  serviceLines,
  onSaved,
}: {
  businessUnitId: string;
  /** the card's title, e.g. "B2B · CSR" or "B2I" */
  businessUnitName: string;
  /** set for B2B's per-service-line cards; then there is no service-line split inside the card */
  serviceLineId?: string | null;
  year: number;
  month: number;
  week: number;
  readOnly: boolean;
  existing?: WeeklyReview;
  serviceLines: NamedRef[];
  onSaved: () => void;
}) {
  const [f, setF] = useState<Form>(() => (existing ? fromReview(existing) : blank()));
  const [split, setSplit] = useState<Split>(() => splitFromReview(existing));
  const [showSplit, setShowSplit] = useState(false);
  useEffect(() => {
    setF(existing ? fromReview(existing) : blank());
    setSplit(splitFromReview(existing));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id, businessUnitId, serviceLineId, week, year]);

  const save = useAction((body: WeeklyReviewInput) => weeklyReviewApi.save(body), {
    success: 'Saved',
    onSuccess: onSaved,
  });

  const n = (k: string) => Number(String(f[k]).replace(/[^\d.]/g, '')) || 0;
  const submit = (status: 'DRAFT' | 'SUBMITTED') => {
    const body = {
      businessUnitId,
      serviceLineId,
      year,
      month,
      week,
      status,
      remarks: f.remarks.trim() || null,
      serviceLineData: buildSplit(split),
    } as WeeklyReviewInput;
    for (const m of METRICS) {
      (body as unknown as Record<string, number>)[m.key] = n(m.key);
      (body as unknown as Record<string, number>)[NEXT[m.key]] = n(`next${cap(m.key)}`);
    }
    save.mutate(body);
  };

  const splitCount = Object.keys(buildSplit(split) ?? {}).length;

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

      {/* optional: split this week's numbers across service lines (CASPA service_line_data).
          Collapsed by default so the card stays compact. A B2B card is already one service line: no split. */}
      {serviceLines.length > 0 && !serviceLineId && (
        <div className="mt-3 border-t pt-2">
          <button
            type="button"
            onClick={() => setShowSplit(s => !s)}
            className="flex w-full items-center justify-between gap-2 text-left text-[13px] font-medium"
            aria-expanded={showSplit}
          >
            <span>
              Split this week by service line
              {splitCount > 0 && (
                <span className="ml-1.5 text-xs font-normal text-success">{splitCount} filled</span>
              )}
            </span>
            <ChevronDown
              className={cn('size-4 shrink-0 transition-transform', showSplit && 'rotate-180')}
            />
          </button>

          {showSplit && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b text-[11px] text-muted-foreground">
                    <th className="py-1 pr-2 text-left font-medium">Service line</th>
                    {METRICS.map(m => (
                      <th
                        key={m.key}
                        className="px-1 py-1 text-right font-medium whitespace-nowrap"
                      >
                        {m.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {serviceLines.map(sl => (
                    <tr key={sl.id} className="border-b border-dotted">
                      <td className="py-1 pr-2 font-medium whitespace-nowrap">{sl.name}</td>
                      {METRICS.map(m => (
                        <td key={m.key} className="px-0.5 py-0.5">
                          <Input
                            inputMode={m.money ? 'decimal' : 'numeric'}
                            value={split[sl.id]?.[m.key] ?? ''}
                            disabled={readOnly}
                            onChange={e =>
                              setSplit(p => ({
                                ...p,
                                [sl.id]: { ...p[sl.id], [m.key]: e.target.value },
                              }))
                            }
                            className="h-8 w-16 px-1.5 text-right text-xs tabular"
                            aria-label={`${sl.name} ${m.label}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Optional — a breakdown of the numbers above, for reference. It isn’t auto-totalled.
              </p>
            </div>
          )}
        </div>
      )}

      <Field
        label="Remarks"
        htmlFor={`rem-${businessUnitId}-${serviceLineId ?? ''}`}
        className="mt-3"
      >
        <Textarea
          id={`rem-${businessUnitId}-${serviceLineId ?? ''}`}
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
