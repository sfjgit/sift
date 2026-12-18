// File: Consolidation.tsx
// Path: src/features/weekly/Consolidation.tsx
//
// The week's narrative consolidation — CASPA meeting_review_form.php Step 2. Two sections:
// "Overall Sales Discipline" (section A) and "Closing Questions" (section H). Unlike the per-BU
// cards, this is filled ONCE for the whole week, so it saves through its own endpoint, which
// stamps it onto every business-unit row the person has filed for the week. A past week is
// read-only; the panel collapses so it never crowds the cards above it.

'use client';

import { useState } from 'react';
import { ChevronDown, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { cn } from '@/lib/utils';
import { useAction } from '@/hooks/useResource';
import { weeklyReviewApi } from '@/lib/api/endpoints';
import type { Consolidation, ConsolidationInput } from '@/types/weeklyReview';

/** the small numeric inputs that sit in a labelled row (outreach volume, conversion %, …) */
type NumField = { key: keyof Consolidation; label: string; suffix?: string; money?: boolean };

const OUTREACH: NumField[] = [
  { key: 'emailsSent', label: 'Emails sent' },
  { key: 'callsMade', label: 'Calls made' },
  { key: 'linkedinConnects', label: 'LinkedIn connects' },
  { key: 'meetingsFixed', label: 'Meetings fixed' },
];
const CONVERSION: NumField[] = [
  { key: 'outreachToResponse', label: 'Outreach → Response', suffix: '%' },
  { key: 'responseToMeeting', label: 'Response → Meeting', suffix: '%' },
  { key: 'meetingToProposal', label: 'Meeting → Proposal', suffix: '%' },
];
const PIPELINE: NumField[] = [
  { key: 'pipelineAbsoluteRs', label: 'Absolute ₹ value', money: true },
  { key: 'pipelineGrowthPct', label: '% growth or drop', suffix: '%' },
];
const COMMITMENT: NumField[] = [
  { key: 'commitOutreach', label: 'Outreach' },
  { key: 'commitMeetings', label: 'Meetings' },
  { key: 'commitPipelineRs', label: 'Pipeline ₹', money: true },
];

export function ConsolidationPanel({
  year,
  month,
  week,
  readOnly,
  existing,
  onSaved,
}: {
  year: number;
  month: number;
  week: number;
  readOnly: boolean;
  /** the week's closingNotes, pulled from whichever BU row carries it */
  existing?: Consolidation | null;
  onSaved: () => void;
}) {
  // mounted fresh per week (the page keys this on year+week), so the prop is the initial value —
  // no effect needed to re-sync, which keeps renders flat
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Consolidation>(() => existing ?? {});

  const save = useAction((body: ConsolidationInput) => weeklyReviewApi.saveConsolidation(body), {
    success: 'Consolidation saved',
    onSuccess: onSaved,
  });

  const set = (k: keyof Consolidation, v: string) => setF(p => ({ ...p, [k]: v }));
  const submit = () => {
    // drop empty strings so the stored JSON stays tidy
    const clean: Consolidation = {};
    for (const [k, v] of Object.entries(f)) {
      if (typeof v === 'string' && v.trim()) clean[k as keyof Consolidation] = v.trim();
    }
    save.mutate({ year, month, week, closingNotes: Object.keys(clean).length ? clean : null });
  };

  const num = (nf: NumField) => (
    <Field key={nf.key} label={nf.label} htmlFor={`c-${nf.key}`}>
      <div className="relative">
        <Input
          id={`c-${nf.key}`}
          inputMode={nf.money ? 'decimal' : 'numeric'}
          value={f[nf.key] ?? ''}
          disabled={readOnly}
          onChange={e => set(nf.key, e.target.value)}
          className={cn('h-9 text-right tabular', nf.suffix && 'pr-7')}
        />
        {nf.suffix && (
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
            {nf.suffix}
          </span>
        )}
      </div>
    </Field>
  );

  const text = (k: keyof Consolidation, label: string, placeholder?: string) => (
    <Field label={label} htmlFor={`c-${k}`}>
      <Textarea
        id={`c-${k}`}
        rows={2}
        value={f[k] ?? ''}
        disabled={readOnly}
        onChange={e => set(k, e.target.value)}
        placeholder={placeholder}
      />
    </Field>
  );

  const filled = existing && Object.keys(existing).length > 0;

  return (
    <div className="crm-box">
      {/* collapsible header — honours the "hide what's above the table" rule */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <div>
          <h3 className="text-[15px] font-semibold">Consolidation — sales discipline & closing</h3>
          <p className="text-xs text-muted-foreground">
            Filled once for the whole week.{' '}
            {filled ? (
              <span className="text-success">Saved</span>
            ) : (
              <span>Not filled yet</span>
            )}
          </p>
        </div>
        <ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="space-y-5 border-t px-4 py-4">
          {/* ── Section A: overall sales discipline ── */}
          <section className="space-y-3">
            <h4 className="text-[13px] font-semibold text-primary">Overall sales discipline</h4>

            <div>
              <p className="mb-1.5 text-[13px] font-medium">
                1. Total outreach volume in the last 5 days
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{OUTREACH.map(num)}</div>
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-medium">2. Qualified conversations vs outreach</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{CONVERSION.map(num)}</div>
            </div>

            {text(
              'serviceLineAnalysis',
              '3. Which service line consumed maximum effort but gave lowest output? Why?'
            )}

            <div>
              <p className="mb-1.5 text-[13px] font-medium">
                4. Live weighted pipeline value today vs last Friday
              </p>
              <div className="grid grid-cols-2 gap-3">{PIPELINE.map(num)}</div>
            </div>

            {text(
              'topDeals',
              '5. Top 3 deals that can close in the next 14–30 days — owner & blocker'
            )}
          </section>

          {/* ── Section H: closing questions ── */}
          <section className="space-y-3 border-t pt-4">
            <h4 className="text-[13px] font-semibold text-primary">Closing questions</h4>
            {text('marketLearning', '1. What did we learn from the market in the last 5 days?')}
            {text('ceoIntervention', '2. Which service line needs CEO intervention this week?')}
            {text('dealBlockers', '3. Top 3 reasons deals are not moving fast enough?')}
            {text(
              'introductionsDeployment',
              '4. If I give you 10 high-value introductions, where will you deploy them?'
            )}
            <div>
              <p className="mb-1.5 text-[13px] font-medium">
                5. Your commitment for the next 5 working days
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{COMMITMENT.map(num)}</div>
            </div>
          </section>

          {!readOnly && (
            <div className="flex items-center justify-end gap-2 border-t pt-3">
              <p className="mr-auto text-xs text-muted-foreground">
                Fill at least one business unit above first.
              </p>
              <Button size="sm" disabled={save.isPending} onClick={submit}>
                {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
                Save consolidation
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
