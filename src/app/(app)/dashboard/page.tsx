// File: page.tsx
// Path: src/app/(app)/dashboard/page.tsx
//
// SPOC DASHBOARD — rebuilt from CASPA's combined_spoc_dashboard.php (10 Dec 2026).
//
// EVERY WORD ON THIS PAGE IS CASPA'S OWN. Not ours, not a nicer synonym: "Total Clients",
// "Clients without SPOC", "Any gap", "Has email & mobile", "Category Report" and "Click any
// number to see those records" are lifted from that file exactly as they appeared on screen.
// The people reading this page have used those words for years; renaming them to something we
// prefer only means they ask what it means and nobody can answer. If a label needs changing,
// change it to another of CASPA's words or leave it alone.
//
// It measures what that page measured: who we hold, and who we cannot contact. No money on it —
// there is none on CASPA's either.
//
// Two differences from the original, both on purpose:
//   • CASPA had SIX near-identical files for this (CSR / KaaS / TaaS / B2G / B2I / combined)
//     which have already drifted thousands of lines apart. This is one page; the slice you
//     want is the business unit × service line switch, the same control the clients list uses.
//     The data model is what makes that possible — one client, per-unit facts beside it.
//   • every figure opens the records behind it, as CASPA's did. A number you cannot open is
//     decoration.
//
// Your own work (Today, boards, activity) moved to /workspace — it is a different job.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  AtSign,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleSlash,
  Copy,
  IndianRupee,
  Megaphone,
  Phone,
  Target,
  TrendingUp,
  ContactRound,
  Link2,
  Search,
  UserX,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { PageTitle } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import { StatCard } from '@/components/common/StatCard';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { CoverageBars } from '@/features/coverage/CoverageBars';
import { useMasters } from '@/hooks/queries';
import { useDebounce } from 'use-debounce';
import { coverageApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';

/** big rupee figures the way the business says them: ₹1,308 Cr, ₹5.2 L */
const crore = (v: string | number) => {
  const n = Number(v) || 0;
  if (n >= 1e7) return `₹${fmtNumber(Math.round(n / 1e7))} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${fmtNumber(n)}`;
};
import { cn } from '@/lib/utils';
import type { CoverageField, CoverageGroupBy } from '@/types/meetings';

type Owner = 'me' | 'team' | 'all';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const GROUPS: { value: CoverageGroupBy; label: string }[] = [
  { value: 'category', label: 'Client Category' },
  { value: 'businessUnit', label: 'Business Unit' },
  { value: 'serviceLine', label: 'Service Line' },
  { value: 'state', label: 'State' },
];

/**
 * One of CASPA's chips: the figure, and the way straight to those rows.
 * `tone="gap"` is something missing (bad when it is a big share), `tone="have"` is something
 * we hold — the two groups CASPA labelled "Missing data" and "Has data".
 */
function Chip({
  label,
  count,
  total,
  href,
  icon: Icon,
  tone = 'gap',
  sub,
}: {
  label: string;
  count: number;
  total: number;
  href?: string;
  icon: typeof AtSign;
  tone?: 'gap' | 'have';
  sub?: string;
}) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  const bad = tone === 'gap' && pct >= 40;
  const body = (
    <>
      <Icon
        aria-hidden
        className={cn('size-4 shrink-0', bad ? 'text-destructive' : 'text-muted-foreground')}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{sub ?? `${pct}% of SPOCs`}</span>
      </span>
      <span className={cn('shrink-0 text-[17px] font-semibold tabular', bad && 'text-destructive')}>
        {fmtNumber(count)}
      </span>
    </>
  );
  const box = cn(
    'flex items-center gap-2 rounded-lg border px-3 py-2',
    bad ? 'border-destructive/30 bg-destructive/5' : 'bg-card',
    href &&
      'transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
  );
  // only a real filter to land on becomes a link; otherwise it is a plain figure, not a dead link
  return href ? (
    <Link href={href} className={box}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function Breakdown({
  title,
  field,
  params,
  filterKey,
  filterTo,
  tone,
}: {
  title: string;
  field: CoverageField;
  params: Record<string, string | undefined>;
  filterKey?: string;
  /** category and state are facts about the CLIENT, so those bars open the clients list */
  filterTo?: '/clients' | '/spocs';
  tone?: 'primary' | 'info' | 'violet';
}) {
  const q = useQuery({
    queryKey: ['coverage', 'by', field, params],
    queryFn: () => coverageApi.by(field, params),
  });
  return (
    <Panel title={title}>
      <CoverageBars
        rows={q.data ?? []}
        loading={q.isLoading}
        filterKey={filterKey}
        filterTo={filterTo}
        tone={tone}
      />
    </Panel>
  );
}

type ReportRow = NonNullable<Awaited<ReturnType<typeof coverageApi.report>>>[number];
type NumKey =
  | 'totalClients'
  | 'clientsWithSpoc'
  | 'clientsWithoutSpoc'
  | 'spocs'
  | 'hasEmail'
  | 'noEmail'
  | 'hasMobile'
  | 'noMobile'
  | 'hasEmailAndMobile'
  | 'hasLinkedin'
  | 'noLinkedin';
interface DrillCtx {
  owner: Owner;
  buId: string | null;
  slId: string | null;
}

/** the group a row stands for, as filters on each list */
const groupParam = (
  key: string | null,
  groupBy: CoverageGroupBy,
  list: 'clients' | 'spocs'
): string[] => {
  if (!key) return [];
  const v = encodeURIComponent(key);
  if (groupBy === 'businessUnit') return [list === 'clients' ? `businessUnitId=${v}` : `bu=${v}`];
  if (groupBy === 'serviceLine') return [list === 'clients' ? `serviceLineId=${v}` : `sl=${v}`];
  if (groupBy === 'state') return [`state=${v}`];
  return [list === 'clients' ? `categoryId=${v}` : `clientCategoryId=${v}`];
};
const clientsHref = (extra: string[]) => (key: string | null, g: CoverageGroupBy, c: DrillCtx) =>
  `/clients?${[...groupParam(key, g, 'clients'), ...(c.buId ? [`businessUnitId=${c.buId}`] : []), ...(c.slId ? [`serviceLineId=${c.slId}`] : []), ...extra].join('&')}`;
const spocsHref = (extra: string[]) => (key: string | null, g: CoverageGroupBy, c: DrillCtx) =>
  `/workspace?${['view=spocs', `owner=${c.owner}`, ...groupParam(key, g, 'spocs'), ...(c.buId ? [`bu=${c.buId}`] : []), ...(c.slId ? [`sl=${c.slId}`] : []), ...extra].join('&')}`;

const REPORT_COLS: {
  key: NumKey;
  label: string;
  kind: 'clients' | 'spocs';
  hint?: string;
  tone?: (v: number) => string | false;
  href: (key: string | null, g: CoverageGroupBy, c: DrillCtx) => string;
}[] = [
  { key: 'totalClients', label: 'Total Clients', kind: 'clients', href: clientsHref([]) },
  {
    key: 'clientsWithSpoc',
    label: 'Clients (with SPOC)',
    kind: 'clients',
    tone: () => 'text-success',
    href: clientsHref(['hasSpocs=yes']),
  },
  {
    key: 'clientsWithoutSpoc',
    label: 'No SPOC',
    kind: 'clients',
    tone: v => v > 0 && 'font-semibold text-destructive',
    href: clientsHref(['missing=spocs']),
  },
  { key: 'spocs', label: 'SPOCs', kind: 'spocs', href: spocsHref([]) },
  { key: 'hasEmail', label: 'Has Email', kind: 'spocs', href: spocsHref(['has=email']) },
  {
    key: 'noEmail',
    label: 'No Email',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=email']),
  },
  { key: 'hasMobile', label: 'Has Mobile', kind: 'spocs', href: spocsHref(['has=phone']) },
  {
    key: 'noMobile',
    label: 'No Mobile',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=phone']),
  },
  {
    key: 'hasEmailAndMobile',
    label: 'Has Email & Mobile',
    kind: 'spocs',
    tone: () => 'font-medium',
    href: spocsHref(['has=email,phone']),
  },
  { key: 'hasLinkedin', label: 'Has LinkedIn', kind: 'spocs', href: spocsHref(['has=linkedin']) },
  {
    key: 'noLinkedin',
    label: 'No LinkedIn',
    kind: 'spocs',
    tone: () => 'text-muted-foreground',
    href: spocsHref(['missing=linkedin']),
  },
];

/** CASPA's "All Categories" grand row */
const totalRow = (rows: ReportRow[]): ReportRow => {
  const t = { ...rows[0]!, key: '__all', label: 'All' } as ReportRow;
  for (const c of REPORT_COLS)
    (t as Record<NumKey, number>)[c.key] = rows.reduce((n, r) => n + (r[c.key] ?? 0), 0);
  return t;
};

/** CASPA category_report_export — the table as CSV, grand total included */
const exportReport = (groupLabel: string, rows: ReportRow[]) => {
  const all = [...rows, totalRow(rows)];
  const csv = [
    [groupLabel, ...REPORT_COLS.map(c => c.label)],
    ...all.map(r => [r.label, ...REPORT_COLS.map(c => String(r[c.key] ?? 0))]),
  ]
    .map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
  a.download = `category-report-${groupLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

function CoveragePage() {
  const { can } = usePermissions();
  const [owner, setOwner] = useState<Owner>('all');
  const [buId, setBuId] = useState<string | null>(null);
  const [slId, setSlId] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<CoverageGroupBy>('category');
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 300);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  const params = useMemo(
    () => ({
      owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      search: search || undefined,
    }),
    [owner, buId, slId, search]
  );

  const summary = useQuery({
    queryKey: ['coverage', 'summary', params],
    queryFn: () => coverageApi.summary(params),
  });
  const report = useQuery({
    queryKey: ['coverage', 'report', groupBy, params],
    queryFn: () => coverageApi.report(groupBy, params),
  });

  const d = summary.data;
  const spocTotal = d?.spocs.total ?? 0;
  const drillCtx: DrillCtx = { owner, buId, slId };
  // the filters a gap chip carries into the SPOC list
  const spocLink = (q: string) => {
    const bits = [q];
    if (buId) bits.push(`businessUnitId=${buId}`);
    if (slId) bits.push(`serviceLineId=${slId}`);
    return `/spocs?${bits.join('&')}`;
  };

  return (
    <div className="space-y-4">
      <div>
        <PageTitle hint="Clients and SPOCs in your scope, and what is missing on them.">
          SPOC Dashboard
        </PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Click any number to see those records. Your own work moved to{' '}
          <Link href="/workspace" className="font-medium text-primary hover:underline">
            My workspace
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-44"
        />
        <Combobox
          value={slId}
          onChange={setSlId}
          options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          placeholder="All service lines"
          clearable
          className="w-44"
        />
        <div className="relative min-w-44 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Search client…"
            aria-label="Search clients"
            className="h-9 pl-8"
          />
        </div>
      </div>

      {/* ── the actions CASPA kept on this toolbar: qualify, call, campaign ── */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">Work this slice:</span>
        <Button size="sm" variant="outline" asChild>
          <Link href={spocLink('callPriority=true')}>
            <Phone /> Call priority
          </Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href={spocLink('leadStage=MQL')}>
            <Target /> MQL leads
          </Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href={spocLink('leadStage=SQL')}>
            <TrendingUp /> SQL leads
          </Link>
        </Button>
        {can('outreach.manage') && (
          <Button size="sm" asChild>
            <Link
              href={`/campaigns/new${
                buId || slId
                  ? `?${[buId && `businessUnitId=${buId}`, slId && `serviceLineId=${slId}`]
                      .filter(Boolean)
                      .join('&')}`
                  : ''
              }`}
            >
              <Megaphone /> New campaign for these
            </Link>
          </Button>
        )}
      </div>

      {/* ── the headline: who we hold, and who we cannot reach at all ── */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Clients"
          value={d?.clients.total}
          hint="in scope, with or without a SPOC"
          icon={Building2}
          href="/clients"
          loading={summary.isLoading}
        />
        <StatCard
          label="Clients"
          value={d?.clients.withSpoc}
          hint="distinct in view · with SPOC"
          icon={ContactRound}
          accent="success"
          loading={summary.isLoading}
        />
        <StatCard
          label="Clients without SPOC"
          value={d?.clients.withoutSpoc}
          hint="in scope, no SPOC in this view"
          icon={UserX}
          accent="danger"
          href="/clients?missing=spocs"
          loading={summary.isLoading}
        />
        <StatCard
          label="SPOCs"
          value={d?.spocs.total}
          hint={d ? `${d.spocs.perClient} avg per client` : undefined}
          icon={ContactRound}
          href="/spocs"
          loading={summary.isLoading}
        />
        <StatCard
          label="Unique emails"
          value={d?.spocs.uniqueEmails}
          hint={
            d?.spocs.duplicateEmails ? `${d.spocs.duplicateEmails} duplicate email` : 'all distinct'
          }
          icon={AtSign}
          accent="info"
          loading={summary.isLoading}
        />
      </div>

      {/* ── the gaps, each one a way into the rows ── */}
      <Panel title="Missing data" description="Click any number to see those records.">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Chip
            label="No email"
            count={d?.reach.noEmail ?? 0}
            total={spocTotal}
            icon={AtSign}
            href={spocLink('missing=email')}
          />
          <Chip
            label="No mobile"
            count={d?.reach.noMobile ?? 0}
            total={spocTotal}
            icon={Phone}
            href={spocLink('missing=phone')}
          />
          <Chip
            label="No LinkedIn"
            count={d?.reach.noLinkedin ?? 0}
            total={spocTotal}
            icon={Link2}
            href={spocLink('missing=linkedin')}
          />
          <Chip
            label="Any gap"
            count={d?.reach.anyGap ?? 0}
            total={spocTotal}
            icon={AlertTriangle}
            href={spocLink('missing=any')}
          />
          <Chip
            label="Duplicate email"
            count={d?.spocs.duplicateRows ?? 0}
            total={spocTotal}
            icon={Copy}
            sub={
              d?.spocs.duplicateEmails
                ? `${fmtNumber(d.spocs.duplicateEmails)} addresses shared`
                : undefined
            }
            href={spocLink('duplicateEmail=true')}
          />
        </div>
      </Panel>

      <Panel title="Has data" description="Click any number to see those records.">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Chip
            label="Has email"
            tone="have"
            count={d?.reach.email ?? 0}
            total={spocTotal}
            icon={AtSign}
            href={spocLink('has=email')}
          />
          <Chip
            label="Has mobile"
            tone="have"
            count={d?.reach.mobile ?? 0}
            total={spocTotal}
            icon={Phone}
            href={spocLink('has=phone')}
          />
          <Chip
            label="Has email &amp; mobile"
            tone="have"
            count={d?.reach.emailAndMobile ?? 0}
            total={spocTotal}
            icon={BadgeCheck}
            href={spocLink('has=email,phone')}
          />
          <Chip
            label="Has LinkedIn"
            tone="have"
            count={d?.reach.linkedin ?? 0}
            total={spocTotal}
            icon={Link2}
            href={spocLink('has=linkedin')}
          />
        </div>
        {d && (
          <p className="mt-2 text-xs text-muted-foreground">
            Has email &amp; mobile: {fmtNumber(d.reach.emailAndMobile)} of {fmtNumber(spocTotal)}{' '}
            SPOCs.
          </p>
        )}
      </Panel>

      {/* ── where they are ── */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Breakdown
          title="SPOCs by client category"
          field="category"
          params={params}
          filterTo="/clients"
          filterKey="categoryId"
        />
        <Breakdown
          title="SPOCs by state"
          field="state"
          params={params}
          filterTo="/clients"
          filterKey="state"
          tone="info"
        />
        <Breakdown title="SPOCs by designation" field="designation" params={params} tone="violet" />
      </div>

      {/* ── CSR money, programmes and who has been worked ── */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel
          title="CSR spend"
          description="The biggest CSR spenders in scope — the figure CASPA leads with."
        >
          <div className="mb-3 flex items-baseline gap-2">
            <IndianRupee aria-hidden className="size-5 text-success" />
            <span className="text-2xl font-semibold tabular text-success">
              {d ? crore(d.csr.totalSpentRs) : '—'}
            </span>
            <span className="text-xs text-muted-foreground">
              across {fmtNumber(d?.csr.clientsWithFigure ?? 0)} clients with a figure
            </span>
          </div>
          {d?.csr.topSpenders.length ? (
            <ol className="space-y-1">
              {d.csr.topSpenders.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2 text-[13.5px]">
                  <span className="w-4 text-right tabular text-muted-foreground">{i + 1}</span>
                  <Link
                    href={`/clients/${c.id}`}
                    className="min-w-0 flex-1 truncate hover:text-primary"
                  >
                    {c.name}
                  </Link>
                  {c.fy && <span className="text-xs text-muted-foreground">{c.fy}</span>}
                  <span className="shrink-0 font-semibold tabular text-success">
                    {crore(c.spentRs)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-muted-foreground">No CSR figures in this slice.</p>
          )}
        </Panel>

        <div className="space-y-3">
          <Panel title="Programmes" description="Clients with a CSR skilling programme on file.">
            <div className="grid grid-cols-2 gap-2">
              <Chip
                label="Has a programme"
                tone="have"
                count={d?.programs.withPrograms ?? 0}
                total={d?.clients.total ?? 0}
                icon={CheckCircle2}
              />
              <Chip
                label="No programme"
                count={d?.programs.withoutPrograms ?? 0}
                total={d?.clients.total ?? 0}
                icon={CircleSlash}
              />
            </div>
          </Panel>

          <Panel
            title="Worked"
            description="Clients someone has a task, call or meeting on. (Our definition — confirm the rule with the team.)"
          >
            <div className="grid grid-cols-2 gap-2">
              <Chip
                label="Worked"
                tone="have"
                count={d?.worked.clients ?? 0}
                total={d?.clients.total ?? 0}
                icon={Target}
              />
              <Chip
                label="Not worked"
                count={d?.worked.notWorked ?? 0}
                total={d?.clients.total ?? 0}
                icon={CircleSlash}
              />
            </div>
          </Panel>
        </div>
      </div>

      {/* ── the matrix: CASPA's Category Report, groupable. Every number opens those records
           (clients → /clients, SPOCs → the workspace roster), the last row is CASPA's
           "All" grand total, and the table exports as CSV (CASPA category_report_export). ── */}
      <Panel
        title="Category Report"
        description="Click any number to see those records."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!report.data?.length}
              onClick={() =>
                exportReport(
                  GROUPS.find(g => g.value === groupBy)?.label ?? 'Group',
                  report.data ?? []
                )
              }
            >
              <Download /> Export
            </Button>
            <Combobox
              value={groupBy}
              onChange={v => v && setGroupBy(v as CoverageGroupBy)}
              options={GROUPS}
              className="w-44"
              size="sm"
            />
          </div>
        }
      >
        <div className="crm-box overflow-x-auto">
          <table className="crm-sheet">
            <caption className="sr-only">
              Category Report by {GROUPS.find(g => g.value === groupBy)?.label}
            </caption>
            <thead>
              <tr>
                <th scope="col">{GROUPS.find(g => g.value === groupBy)?.label}</th>
                {REPORT_COLS.map(c => (
                  <th key={c.key} scope="col" className="text-right" title={c.hint}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.isLoading ? (
                <tr>
                  <td
                    colSpan={REPORT_COLS.length + 1}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Counting…
                  </td>
                </tr>
              ) : !report.data?.length ? (
                <tr>
                  <td
                    colSpan={REPORT_COLS.length + 1}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Nothing in this slice yet
                  </td>
                </tr>
              ) : (
                [...report.data, totalRow(report.data)].map(r => {
                  const isTotal = r.key === '__all';
                  return (
                    <tr
                      key={r.key || r.label}
                      className={cn(isTotal && 'border-t-2 bg-muted/40 font-semibold')}
                    >
                      <td className="font-medium">{r.label}</td>
                      {REPORT_COLS.map(c => {
                        const v = r[c.key];
                        const href = c.href(r.key, groupBy, drillCtx);
                        return (
                          <td key={c.key} className={cn('text-right tabular', c.tone?.(v))}>
                            {v > 0 && !isTotal ? (
                              <Link
                                href={href}
                                className="hover:underline"
                                title={`Open these ${c.kind === 'clients' ? 'clients' : 'SPOCs'}`}
                              >
                                {fmtNumber(v)}
                              </Link>
                            ) : (
                              fmtNumber(v)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {groupBy === 'serviceLine' && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            A client in several service lines is counted in each, so the All row can be more than
            the number of clients.
          </p>
        )}
        {groupBy === 'state' && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Rows are by the client’s main office; a SPOC drill opens SPOCs located in that state.
          </p>
        )}
      </Panel>
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <CoveragePage />
    </RequirePermission>
  );
}
