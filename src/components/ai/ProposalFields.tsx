// File: ProposalFields.tsx
// Path: src/components/ai/ProposalFields.tsx
//
// The assistant's proposal as a small form: every field it sent becomes a real input — text,
// note, email, mobile, date & time, a pick-list, a tick box — filled with what it understood,
// required ones marked. They edit exactly what will be saved (calls[i].body[key]), so the person
// types the details instead of being asked "which one?" again and again.

'use client';

import { Combobox } from '@/components/pickers/Combobox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { AiActionCall, AiActionField } from '@/types/ai';

/** "2026-12-26T10:00:00+05:30" → "2026-12-26T10:00" for <input type="datetime-local"> (IST) */
const toLocal = (v: unknown) => {
  if (typeof v !== 'string' || !v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? `${v}:00+05:30` : undefined);

const valueOf = (calls: AiActionCall[], f: AiActionField) => calls[f.call ?? 0]?.body?.[f.key];

export const isFilled = (calls: AiActionCall[], f: AiActionField) => {
  const v = valueOf(calls, f);
  return f.type === 'checkbox' ? v === true : typeof v === 'string' ? !!v.trim() : v != null;
};

/** the required fields still empty, by label */
export const missingFields = (calls: AiActionCall[], fields: AiActionField[] = []) =>
  fields.filter(f => f.required && !isFilled(calls, f)).map(f => f.label);

/** strip empty strings before sending (an empty optional box means "not given") */
export const cleanCalls = (calls: AiActionCall[]) =>
  calls.map(c =>
    c.body
      ? {
          ...c,
          body: Object.fromEntries(
            Object.entries(c.body).filter(([, v]) => !(typeof v === 'string' && !v.trim()))
          ),
        }
      : c
  );

export function ProposalFields({
  fields,
  calls,
  onChange,
  disabled,
}: {
  fields: AiActionField[];
  calls: AiActionCall[];
  onChange: (calls: AiActionCall[]) => void;
  disabled?: boolean;
}) {
  const set = (f: AiActionField, value: unknown, also?: Record<string, unknown>) => {
    const i = f.call ?? 0;
    onChange(
      calls.map((c, n) =>
        n === i ? { ...c, body: { ...(c.body ?? {}), [f.key]: value, ...(also ?? {}) } } : c
      )
    );
  };

  return (
    <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
      {fields.map(f => {
        const v = valueOf(calls, f);
        const empty = f.required && !isFilled(calls, f);
        const wide = f.type === 'textarea' || f.type === 'text';
        const label = (
          <label className="mb-1 block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {f.label}
            {f.required ? (
              <span className="text-destructive"> *</span>
            ) : (
              <span className="font-normal normal-case"> · optional</span>
            )}
          </label>
        );
        const ring = empty && 'border-amber-500/70';
        return (
          <div
            key={`${f.call ?? 0}-${f.key}`}
            className={cn(wide || f.type === 'select' ? 'sm:col-span-2' : '')}
          >
            {f.type === 'checkbox' ? (
              <label className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={v === true}
                  disabled={disabled}
                  onChange={e => set(f, e.target.checked)}
                />
                {f.label}
              </label>
            ) : (
              <>
                {label}
                {f.type === 'textarea' ? (
                  <Textarea
                    rows={3}
                    value={typeof v === 'string' ? v : ''}
                    disabled={disabled}
                    onChange={e => set(f, e.target.value)}
                    className={cn('bg-background text-[14px]', ring)}
                  />
                ) : f.type === 'select' ? (
                  <Combobox
                    value={typeof v === 'string' ? v : null}
                    onChange={x => {
                      const opt = f.options?.find(o => o.value === x);
                      set(f, x ?? undefined, opt?.also);
                    }}
                    options={(f.options ?? []).map(o => ({ value: o.value, label: o.label }))}
                    placeholder={`Pick ${f.label.toLowerCase()}`}
                    className={cn('bg-background', ring)}
                  />
                ) : f.type === 'datetime' ? (
                  <Input
                    type="datetime-local"
                    value={toLocal(v)}
                    disabled={disabled}
                    onChange={e => set(f, fromLocal(e.target.value))}
                    className={cn('h-9 bg-background', ring)}
                  />
                ) : (
                  <Input
                    type={f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text'}
                    value={typeof v === 'string' ? v : ''}
                    disabled={disabled}
                    onChange={e => set(f, e.target.value)}
                    className={cn('h-9 bg-background', ring)}
                  />
                )}
                {f.hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{f.hint}</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
