// File: page.tsx
// Path: src/app/(app)/weekly-review/page.tsx
//
// Weekly Plan & Review — CASPA meeting_review_form.php, cleaned up. You fill one card per
// business unit each week (this week's actuals + next week's plan); a lead switches to the team
// view to read everyone's and the roll-up, and see who hasn't filed. Past weeks are read-only.

'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Lock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Combobox } from '@/components/pickers/Combobox';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { UserAvatar } from '@/components/common/UserAvatar';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { WeekForm } from '@/features/weekly/WeekForm';
import { ConsolidationPanel } from '@/features/weekly/Consolidation';
import type { Consolidation } from '@/types/weeklyReview';
import { useMasters } from '@/hooks/queries';
import { weeklyReviewApi } from '@/lib/api/endpoints';
import { fmtInr, fullName } from '@/lib/format';

// CASPA keeps the review per calendar month and per WEEK-OF-MONTH (W1..W6), not per ISO week.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
type Period = { year: number; month: number; week: number };
function nowPeriod(): Period {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1, week: Math.ceil(d.getDate() / 7) };
}
/** step by week-of-month, rolling across months (and years) */
const shiftWeek = (p: Period, by: number): Period => {
  let { year, month, week } = p;
  week += by;
  while (week < 1) {
    month -= 1;
    week += 6;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
  }
  while (week > 6) {
    month += 1;
    week -= 6;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return { year, month, week };
};

function WeeklyReviewPage() {
  const { can } = usePermissions();
  const canTeam = can('clients.assign');
  // a lead/admin lands on the team roll-up (their own card set is usually empty)
  const [view, setView] = useState<'mine' | 'team'>(canTeam ? 'team' : 'mine');
  const [now] = useState(nowPeriod);
  const [periodOverride, setPeriodOverride] = useState<Period | null>(null);

  // open on a month that actually has data instead of an empty current week
  const periodsQ = useQuery({
    queryKey: ['weekly-review', 'periods'],
    queryFn: () => weeklyReviewApi.periods(),
  });
  const defaultPeriod: Period = useMemo(() => {
    const ps = periodsQ.data;
    if (ps?.length && !ps.some(p => p.year === now.year && p.month === now.month))
      return { year: ps[0].year, month: ps[0].month, week: 1 };
    return now;
  }, [periodsQ.data, now]);
  const period = periodOverride ?? defaultPeriod;
  const setPeriod = setPeriodOverride;
  const isThisWeek =
    period.year === now.year && period.month === now.month && period.week === now.week;
  const years = useMemo(() => {
    const set = new Set<number>([now.year, now.year - 1]);
    for (const p of periodsQ.data ?? []) set.add(p.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [periodsQ.data, now.year]);

  const bus = useMasters('business-units').data ?? [];
  // OEM is KaaS family and is reviewed inside the KaaS card (CASPA's "KaaS & OEM" target)
  const serviceLines = (useMasters('service-lines', { activeOnly: true }).data ?? [])
    .filter(s => (s.code ?? s.name).toUpperCase() !== 'OEM')
    .map(s => ({ id: s.id, name: s.name }));

  // the review cards: B2B is reviewed per service line (CASPA's CSR / KaaS / TaaS review days); B2I and B2G once.
  // BU = B2B / B2I / B2G (customer type), service line = what we sell — never mixed.
  const streams = bus
    .filter(b => b.isActive)
    .flatMap(b =>
      (b.code ?? b.name).toUpperCase() === 'B2B' && serviceLines.length
        ? serviceLines.map(sl => ({
            key: `${b.id}:${sl.id}`,
            buId: b.id,
            slId: sl.id as string | null,
            name: `${b.name} · ${sl.name}`,
          }))
        : [{ key: b.id, buId: b.id, slId: null as string | null, name: b.name }]
    );

  const mine = useQuery({
    queryKey: ['weekly-review', 'mine', period],
    queryFn: () => weeklyReviewApi.mine(period),
    enabled: view === 'mine',
  });
  const team = useQuery({
    queryKey: ['weekly-review', 'team', period],
    queryFn: () => weeklyReviewApi.team(period),
    enabled: view === 'team',
  });

  const readOnly = mine.data?.readOnly ?? false;
  const t = team.data?.total;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <PageTitle hint="What you did this week and plan next — per business unit.">
            Weekly Plan &amp; Review
          </PageTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Fill one card per business unit. A past week locks and becomes read-only.
          </p>
        </div>
        {canTeam && (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'mine', label: 'Mine' },
              { value: 'team', label: 'My team' },
            ]}
          />
        )}
      </div>

      {/* period navigator — month + year + week-of-month, matching CASPA's "Dec 2026 | W3" */}
      <div className="flex flex-wrap items-center gap-2">
        <Combobox
          value={String(period.month)}
          onChange={v => setPeriod({ ...period, month: Number(v) || period.month })}
          options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
          className="w-28"
        />
        <Combobox
          value={String(period.year)}
          onChange={v => setPeriod({ ...period, year: Number(v) || period.year })}
          options={years.map(y => ({ value: String(y), label: String(y) }))}
          className="w-24"
        />
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Previous week"
            onClick={() => setPeriod(shiftWeek(period, -1))}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-12 text-center text-sm font-semibold">W{period.week}</span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Next week"
            disabled={period.week >= 6}
            onClick={() => setPeriod(shiftWeek(period, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        {isThisWeek ? (
          <span className="text-xs text-primary">(this week)</span>
        ) : (
          <Button size="xs" variant="outline" onClick={() => setPeriod(now)}>
            This week
          </Button>
        )}
        {readOnly && view === 'mine' && (
          <Pill tone="neutral">
            <Lock className="size-3" /> Closed — read only
          </Pill>
        )}
      </div>

      {view === 'mine' ? (
        mine.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 lg:grid-cols-2">
              {streams.map(st => (
                <WeekForm
                  key={st.key}
                  businessUnitId={st.buId}
                  businessUnitName={st.name}
                  serviceLineId={st.slId}
                  year={period.year}
                  month={period.month}
                  week={period.week}
                  readOnly={readOnly}
                  existing={mine.data?.reviews.find(
                    r => r.businessUnit.id === st.buId && (r.serviceLineId ?? null) === st.slId
                  )}
                  serviceLines={serviceLines}
                  onSaved={() => void mine.refetch()}
                />
              ))}
            </div>
            <ConsolidationPanel
              key={`${period.year}-${period.month}-${period.week}`}
              year={period.year}
              month={period.month}
              week={period.week}
              readOnly={readOnly}
              existing={
                (mine.data?.reviews.find(r => r.closingNotes)?.closingNotes as
                  | Consolidation
                  | undefined) ?? null
              }
              onSaved={() => void mine.refetch()}
            />
          </div>
        )
      ) : team.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-3">
          {/* team roll-up */}
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              compact
              label="Meetings (virtual + in-person)"
              value={(t?.virtualMeetings ?? 0) + (t?.inpersonMeetings ?? 0)}
            />
            <StatCard compact label="Data grabbing" value={t?.dataGrabbing ?? 0} accent="info" />
            <StatCard
              compact
              label="Proposals submitted"
              value={t?.proposalSubmittedNo ?? 0}
              hint={t ? fmtInr(t.proposalSubmittedRs) : undefined}
              accent="violet"
            />
            <StatCard
              compact
              label="Proposals closed"
              value={t?.proposalClosedNo ?? 0}
              hint={t ? fmtInr(t.proposalClosedRs) : undefined}
              accent="success"
            />
          </div>

          {!!team.data?.missing.length && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-[13px]">
              <Users className="size-4 text-warning" />
              <span>Not filed yet:</span>
              {team.data.missing.map(m => (
                <span key={m.id} className="inline-flex items-center gap-1">
                  <UserAvatar person={m} size="xs" /> {fullName(m)}
                </span>
              ))}
            </div>
          )}

          <div className="crm-box crm-scroll">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">BU</th>
                  <th scope="col" className="text-right">
                    Meetings
                  </th>
                  <th scope="col" className="text-right">
                    Emails
                  </th>
                  <th scope="col" className="text-right">
                    Data
                  </th>
                  <th scope="col" className="text-right">
                    Proposals sub.
                  </th>
                  <th scope="col" className="text-right">
                    Closed (₹)
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {team.data?.reviews.map(r => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[13px]">
                        <UserAvatar person={r.user} size="xs" /> {fullName(r.user)}
                      </span>
                    </td>
                    <td>
                      {r.businessUnit.code ?? r.businessUnit.name}
                      {r.serviceLine && ` · ${r.serviceLine.name}`}
                    </td>
                    <td className="text-right tabular">{r.virtualMeetings + r.inpersonMeetings}</td>
                    <td className="text-right tabular">{r.emailsPlanned}</td>
                    <td className="text-right tabular">{r.dataGrabbing}</td>
                    <td className="text-right tabular">
                      {r.proposalSubmittedNo}
                      {Number(r.proposalSubmittedRs) > 0 && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          {fmtInr(r.proposalSubmittedRs)}
                        </span>
                      )}
                    </td>
                    <td className="text-right tabular font-medium text-success">
                      {Number(r.proposalClosedRs) > 0 ? fmtInr(r.proposalClosedRs) : '—'}
                    </td>
                    <td>
                      <Pill tone={r.status === 'SUBMITTED' ? 'success' : 'neutral'}>
                        {r.status === 'SUBMITTED' ? 'Submitted' : 'Draft'}
                      </Pill>
                    </td>
                  </tr>
                ))}
                {!team.data?.reviews.length && (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-muted-foreground">
                      Nobody has filed for this week yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <WeeklyReviewPage />
    </RequirePermission>
  );
}
