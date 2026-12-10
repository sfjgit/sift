// File: Report.tsx
// Path: src/components/record/Report.tsx
//
// The view mode of a detail page: a printed-report look on screen — A4-like sheets on a grey desk,
// each a chapter with a running header, numbered footer, headed sections, key/value blocks and
// ruled tables. Edit turns the page back into forms (RecordMode). Prints one sheet per page.
//
//   <ReportDoc>
//     <ReportPage n={1} total={4} kicker="Client report" title="Company profile" running="Acme Ltd">
//       <ReportSection title="Identity"><ReportKV rows={[['CIN', c.cin], …]} /></ReportSection>
//     </ReportPage>
//   </ReportDoc>

'use client';

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Columns3, FileText, Rows3 } from 'lucide-react';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { fmtDate } from '@/lib/format';

/**
 * How the sheets are laid out (10 Dec 2026).
 *
 *   grid  THE DEFAULT. Sheets side by side, each only as tall as what is on it, and the type
 *         BIGGER than it was — not shrunk. More fits on screen because the sheets sit next to
 *         each other and have stopped being held open to a full page of paper, not because
 *         everything got smaller. Shrinking the text to fit more in would defeat the point.
 *   fit   one column, same sizing — for a narrow window, or reading straight through.
 *   page  the old look: every sheet a full page of paper, for when you want to see the print.
 *
 * Printing always uses the full-page layout, whatever is on screen.
 */
type ReportView = 'grid' | 'fit' | 'page';
const ViewCtx = createContext<ReportView>('grid');

const blank = (v: ReactNode) => v === null || v === undefined || v === '' || v === false;

/** jump straight to a section instead of scrolling for it */
const goTo = (n: number) => {
  document
    .getElementById(`report-section-${n}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

/** the grey desk the sheets lie on, with the bar that gets you around it */
export function ReportDoc({ children, className }: { children: ReactNode; className?: string }) {
  const [view, setView] = useState<ReportView>('grid');

  // the sheets name themselves, so the jump bar needs nothing passed to it
  const sections = Children.toArray(children)
    .filter(isValidElement)
    .map(c => (c as ReactElement<{ n?: number; title?: string }>).props)
    .filter((p): p is { n: number; title: string } => typeof p.n === 'number' && !!p.title);

  return (
    <div
      className={cn(
        'report-doc -mx-3 rounded-xl bg-[color-mix(in_oklch,var(--muted),var(--foreground)_4%)] px-2 py-3 sm:px-6 md:-mx-0 md:py-5 print:m-0 print:bg-transparent print:p-0',
        className
      )}
    >
      {sections.length > 1 && (
        <nav
          aria-label="Report sections"
          className={cn(
            'sticky top-0 z-10 mx-auto mb-3 flex flex-wrap items-center gap-1.5 rounded-lg border bg-card/95 px-2.5 py-2 backdrop-blur print:hidden',
            view === 'grid' ? 'max-w-[1800px]' : 'max-w-[900px]'
          )}
        >
          {sections.map(sec => (
            <button
              key={sec.n}
              type="button"
              onClick={() => goTo(sec.n)}
              className="rounded-md px-2.5 py-1.5 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="tabular-nums opacity-60">{sec.n}.</span> {sec.title}
            </button>
          ))}
          <Segmented
            size="xs"
            className="ml-auto"
            value={view}
            onChange={setView}
            options={[
              {
                value: 'fit',
                label: 'Fit',
                icon: Rows3,
                title: 'Sheets only as tall as they need',
              },
              { value: 'grid', label: 'Grid', icon: Columns3, title: 'All sheets at once' },
              { value: 'page', label: 'Pages', icon: FileText, title: 'Full pages, as printed' },
            ]}
          />
        </nav>
      )}

      <ViewCtx.Provider value={view}>
        <div
          className={cn(
            'mx-auto print:block print:max-w-none print:gap-0',
            view === 'grid'
              ? 'grid max-w-[1800px] items-start gap-5 xl:grid-cols-2 min-[1800px]:grid-cols-3'
              : 'flex max-w-[900px] flex-col gap-5'
          )}
        >
          {children}
        </div>
      </ViewCtx.Provider>
    </div>
  );
}

/** one sheet: running header, chapter title, content, numbered footer */
export function ReportPage({
  n,
  total,
  kicker,
  title,
  running,
  children,
}: {
  n: number;
  total: number;
  /** "Client report" */
  kicker: string;
  /** the chapter: "CSR & financials" */
  title: string;
  /** the record's name, top right of every sheet */
  running: string;
  children: ReactNode;
}) {
  const view = useContext(ViewCtx);
  return (
    <article
      id={`report-section-${n}`}
      className={cn(
        'report-page relative flex scroll-mt-14 flex-col bg-white text-[#1f2933] shadow-[0_1px_3px_rgba(15,23,42,.08),0_12px_32px_-12px_rgba(15,23,42,.25)] ring-1 ring-black/5 dark:bg-[#fbfbf9] print:min-h-0 print:scroll-mt-0 print:shadow-none print:ring-0',
        // only "Pages" holds a sheet open to a full page of paper
        view === 'page' && 'md:min-h-[1100px]'
      )}
    >
      {/* running header */}
      <header className="flex items-center justify-between gap-4 border-b-2 border-[#1e3a8a] px-6 pt-5 pb-2 text-[11.5px] font-semibold tracking-[0.14em] text-[#1e3a8a] uppercase sm:px-12">
        <span>SFJBS · {kicker}</span>
        <span className="truncate text-right text-[#52606d]">{running}</span>
      </header>
      <div className={cn('flex-1 px-6 sm:px-12', view === 'page' ? 'pt-7 pb-8' : 'pt-5 pb-6')}>
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#2563eb] uppercase">
          Section {n}
        </p>
        <h2
          className={cn(
            'mt-1 font-serif leading-tight font-semibold text-[#102a43]',
            view === 'page' ? 'mb-6 text-[28px]' : 'mb-4 text-[25px]'
          )}
        >
          {title}
        </h2>
        <div className={view === 'page' ? 'space-y-7' : 'space-y-5'}>{children}</div>
      </div>
      <footer className="flex items-center justify-between border-t border-[#d9e2ec] px-6 py-3 text-[11.5px] text-[#829ab1] sm:px-12">
        <span>Generated {fmtDate(new Date())} · SFJBS CRM</span>
        <span className="tabular-nums">
          Page {n} of {total}
        </span>
      </footer>
    </article>
  );
}

/** the big title block on the first sheet */
export function ReportCover({
  title,
  subtitle,
  badges,
  facts,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badges?: ReactNode;
  /** small "label: value" pairs under the title */
  facts?: [string, ReactNode][];
}) {
  return (
    <div className="-mt-2 border-b border-[#d9e2ec] pb-6">
      <h1 className="font-serif text-[32px] leading-tight font-bold text-[#102a43] sm:text-[36px]">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-[16.5px] text-[#52606d]">{subtitle}</p>}
      {badges && <div className="mt-3 flex flex-wrap gap-1.5">{badges}</div>}
      {facts && (
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[15px]">
          {facts
            .filter(([, v]) => !blank(v))
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11.5px] font-semibold tracking-wider text-[#829ab1] uppercase">
                  {k}
                </dt>
                <dd className="font-medium text-[#243b53]">{v}</dd>
              </div>
            ))}
        </dl>
      )}
    </div>
  );
}

export function ReportBadge({
  children,
  tone = 'slate',
}: {
  children: ReactNode;
  tone?: 'slate' | 'green' | 'amber' | 'blue';
}) {
  return (
    <span
      className={cn(
        'rounded-sm border px-2 py-0.5 text-[12px] font-semibold tracking-wide uppercase',
        tone === 'green' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
        tone === 'amber' && 'border-amber-200 bg-amber-50 text-amber-800',
        tone === 'blue' && 'border-blue-200 bg-blue-50 text-blue-800',
        tone === 'slate' && 'border-slate-200 bg-slate-50 text-slate-700'
      )}
    >
      {children}
    </span>
  );
}

/** headline figures in a row of boxes */
export function ReportFigures({
  items,
}: {
  items: { label: string; value: ReactNode; note?: string }[];
}) {
  return (
    <div className="grid grid-cols-2 border border-[#d9e2ec] sm:grid-cols-4">
      {items.map((it, i) => (
        <div
          key={it.label}
          className={cn(
            'border-[#d9e2ec] px-4 py-3',
            i % 2 === 1 && 'border-l',
            i >= 2 && 'border-t sm:border-t-0',
            i % 4 !== 0 && 'sm:border-l'
          )}
        >
          <p className="text-[11.5px] font-semibold tracking-wider text-[#829ab1] uppercase">
            {it.label}
          </p>
          <p className="mt-1 text-[21px] font-semibold text-[#102a43] tabular-nums">
            {blank(it.value) ? <span className="text-[#bcccdc]">—</span> : it.value}
          </p>
          {it.note && <p className="text-[12.5px] text-[#829ab1]">{it.note}</p>}
        </div>
      ))}
    </div>
  );
}

/** a numbered heading with a rule, and its content */
export function ReportSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="break-inside-avoid-page">
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-[#bcccdc] pb-1.5">
        <h3 className="text-[14.5px] font-bold tracking-[0.08em] text-[#243b53] uppercase">
          {title}
        </h3>
        {note && <span className="text-[13px] text-[#829ab1]">{note}</span>}
      </div>
      {children}
    </section>
  );
}

/** label / value pairs in two columns */
export function ReportKV({ rows, cols = 2 }: { rows: [string, ReactNode][]; cols?: 1 | 2 }) {
  return (
    <dl className={cn('grid gap-x-10', cols === 2 && 'sm:grid-cols-2')}>
      {rows.map(([k, v]) => (
        <div
          key={k}
          className="grid grid-cols-[150px_minmax(0,1fr)] gap-3 border-b border-dotted border-[#d9e2ec] py-2 text-[15px]"
        >
          <dt className="text-[#627d98]">{k}</dt>
          <dd className="min-w-0 font-medium break-words text-[#243b53]">
            {blank(v) ? <span className="font-normal text-[#bcccdc]">—</span> : v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface ReportColumn<T> {
  label: string;
  value: (row: T) => ReactNode;
  align?: 'right';
  /** wider column */
  grow?: boolean;
}

/** a ruled table like a printed report's */
export function ReportTable<T>({
  columns,
  rows,
  empty = 'Nothing recorded.',
  rowKey,
  foot,
}: {
  columns: ReportColumn<T>[];
  rows: T[];
  empty?: string;
  rowKey: (row: T, i: number) => string;
  /** a totals row */
  foot?: ReactNode[];
}) {
  if (!rows.length) return <ReportEmpty>{empty}</ReportEmpty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr className="border-y-2 border-[#243b53] text-left">
            {columns.map(c => (
              <th
                key={c.label}
                className={cn(
                  'px-2 py-2 text-[11.5px] font-bold tracking-wider whitespace-nowrap text-[#243b53] uppercase',
                  c.align === 'right' && 'text-right',
                  c.grow && 'w-[38%]'
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={rowKey(r, i)}
              className="border-b border-[#e4e7eb] even:bg-[#f7f9fb] print:break-inside-avoid"
            >
              {columns.map(c => {
                const v = c.value(r);
                return (
                  <td
                    key={c.label}
                    className={cn(
                      'px-2 py-1.5 align-top text-[#243b53]',
                      c.align === 'right' && 'text-right whitespace-nowrap tabular-nums'
                    )}
                  >
                    {blank(v) ? <span className="text-[#bcccdc]">—</span> : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr className="border-t-2 border-[#243b53] font-semibold">
              {foot.map((f, i) => (
                <td
                  key={i}
                  className={cn(
                    'px-2 py-1.5',
                    columns[i]?.align === 'right' && 'text-right tabular-nums'
                  )}
                >
                  {f}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function ReportEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="border border-dashed border-[#d9e2ec] px-3 py-2.5 text-[14px] text-[#829ab1] italic">
      {children}
    </p>
  );
}

/** a short paragraph in report type */
export function ReportText({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-7 whitespace-pre-line text-[#334e68]">{children}</p>;
}
