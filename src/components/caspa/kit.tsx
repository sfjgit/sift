// File: kit.tsx
// Path: src/components/caspa/kit.tsx
//
// The few building blocks behind every screen that follows CASPA's layout: captioned fields, section
// headings, the underlined tab strip, pills with a count, the segment switch and the action buttons.
// Layout and wording are CASPA's; the parts, colours in dark mode and accessibility are sift's. Use these
// instead of styling a screen by hand, so every module reads the same.

import type { ReactNode } from 'react';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export const CONTROL =
  'h-9 w-full rounded-md border bg-muted/50 px-2.5 text-[13px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60';
export const PICK_BTN = 'h-8 bg-red-600 px-3 text-xs text-white hover:bg-red-700';
export const GO_BTN = 'h-8 bg-amber-600 text-xs text-white hover:bg-amber-700';

/** CASPA .cc-section-head: small caps heading with a rule to its right */
export function SectionHead({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold tracking-wider text-muted-foreground uppercase after:h-px after:flex-1 after:bg-border after:content-['']">
      {children}
    </div>
  );
}

/** CASPA .cc-field: caption above the control */
export function Field({
  label,
  hint,
  required,
  className,
  group,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** several controls inside: a labelled group rather than one <label> */
  group?: boolean;
  children: ReactNode;
}) {
  const caption = (
    <span className="text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
      {label}
      {required && <span className="text-destructive"> *</span>}
      {hint && <small className="font-normal normal-case"> {hint}</small>}
    </span>
  );
  const cls = cn('flex min-w-32 flex-col gap-1', className);
  return group ? (
    <div role="group" aria-label={label} className={cls}>
      {caption}
      {children}
    </div>
  ) : (
    <label className={cls}>
      {caption}
      {children}
    </label>
  );
}

export function Check({
  checked,
  onChange,
  title,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <label
      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-xs font-semibold"
      title={title}
    >
      <input
        type="checkbox"
        className="size-4 accent-teal-700"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}

/** CASPA .cov-n: the number inside a tab or a pill (… while it loads) */
export function Count({
  n,
  tone,
  failed,
}: {
  n?: number;
  tone?: 'good' | 'bad' | 'on';
  failed?: boolean;
}) {
  return (
    <span
      className={cn(
        'rounded-full px-1.5 py-px text-[11px] font-bold tabular',
        !tone && 'bg-muted text-foreground',
        tone === 'good' && 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        tone === 'bad' && 'bg-red-500/15 text-red-700 dark:text-red-400',
        tone === 'on' && 'bg-white/25 text-white'
      )}
    >
      {failed ? '—' : n === undefined ? '…' : fmtNumber(n)}
    </span>
  );
}

/** CASPA .camp-tab: text tab, underlined when open */
export function StripTab({
  on,
  onClick,
  title,
  small,
  children,
}: {
  on: boolean;
  onClick: () => void;
  title?: string;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={cn(
        '-mb-px inline-flex items-center gap-1.5 border-b-[3px] py-2 font-semibold whitespace-nowrap',
        small ? 'px-2.5 text-xs' : 'px-3.5 text-[13px]',
        on
          ? 'border-teal-700 text-teal-700 dark:border-teal-400 dark:text-teal-400'
          : 'border-transparent hover:border-border'
      )}
    >
      {children}
    </button>
  );
}

/** CASPA's stage / group pills; `count` adds the number inside */
export function PickPill({
  on,
  onClick,
  title,
  count,
  children,
}: {
  on: boolean;
  onClick: () => void;
  title?: string;
  count?: { n?: number; failed?: boolean };
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold',
        on ? 'border-violet-600 bg-violet-600 text-white' : 'bg-muted/50 hover:bg-muted'
      )}
    >
      {children}
      {count && <Count {...count} tone={on ? 'on' : undefined} />}
    </button>
  );
}

/** CASPA .seg-tabs: one joined switch */
export function SegSwitch({
  value,
  onChange,
  options,
  title,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  title?: string;
}) {
  return (
    <span className="inline-flex flex-wrap rounded-lg bg-muted p-0.5" title={title}>
      {options.map(([v, l]) => (
        <button
          key={v || 'all'}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'rounded-md px-3 py-1 text-[13px] font-semibold',
            value === v ? 'bg-violet-600 text-white' : 'hover:bg-background/60'
          )}
        >
          {l}
        </button>
      ))}
    </span>
  );
}
